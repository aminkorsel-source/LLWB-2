// Cloudflare Worker: perantara DeepL & Papago untuk Alkitab Multibahasa.
// Kunci API disimpan sebagai Secret di Cloudflare, tidak pernah masuk ke halaman web.
const DEEPL = { ko: 'KO', en: 'EN', id: 'ID' };
const LANGS = ['ko', 'en', 'id'];

export default {
  async fetch(req, env, ctx) {
    const origin = req.headers.get('Origin') || '';
    const allowed = (env.ALLOWED_ORIGIN || '').split(',').map(s => s.trim()).filter(Boolean);
    const cors = {
      'Access-Control-Allow-Origin': allowed.includes(origin) ? origin : (allowed[0] || 'null'),
      'Access-Control-Allow-Methods': 'POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type',
      'Access-Control-Max-Age': '86400',
      'Vary': 'Origin',
    };
    const json = (o, s = 200) => new Response(JSON.stringify(o), {
      status: s, headers: { ...cors, 'Content-Type': 'application/json; charset=utf-8' } });

    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
    if (req.method !== 'POST') return json({ error: 'method' }, 405);
    if (!allowed.includes(origin)) return json({ error: 'origin' }, 403);

    let b; try { b = await req.json(); } catch { return json({ error: 'json' }, 400); }
    const text = String(b.text || '').trim(), from = b.from, to = b.to;
    const max = Number(env.MAX_CHARS) || 600;
    if (!text || text.length > max) return json({ error: 'length', max }, 400);
    if (!LANGS.includes(from) || !LANGS.includes(to) || from === to) return json({ error: 'lang' }, 400);

    const engines = [];
    if (env.DEEPL_KEY) engines.push('deepl');
    if (env.PAPAGO_ID && env.PAPAGO_SECRET) engines.push('papago');
    if (!engines.length) return json({ error: 'no engine configured' }, 500);

    // cache hasil agar kuota tidak terpakai untuk teks yang sama
    const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode([from, to, engines.join('+'), text].join('|')));
    const hex = [...new Uint8Array(digest)].map(x => x.toString(16).padStart(2, '0')).join('');
    const key = new Request(new URL(req.url).origin + '/__cache/' + hex);
    const hit = await caches.default.match(key);
    if (hit) return new Response(await hit.text(), { headers: { ...cors, 'Content-Type': 'application/json; charset=utf-8' } });

    const run = { deepl, papago };
    const settled = await Promise.allSettled(engines.map(e => run[e](env, text, from, to)));
    const results = [], errors = [];
    settled.forEach((r, i) => (r.status === 'fulfilled' && r.value) ? results.push({ engine: engines[i], text: r.value }) : errors.push(engines[i]));
    if (!results.length) return json({ error: 'upstream', engines: errors }, 502);

    const body = JSON.stringify({ results, errors });
    ctx.waitUntil(caches.default.put(key, new Response(body, { headers: { 'Cache-Control': 'public, max-age=2592000' } })));
    return new Response(body, { headers: { ...cors, 'Content-Type': 'application/json; charset=utf-8' } });
  },
};

async function deepl(env, text, from, to) {
  const host = env.DEEPL_KEY.endsWith(':fx') ? 'api-free.deepl.com' : 'api.deepl.com';
  const r = await fetch('https://' + host + '/v2/translate', {
    method: 'POST',
    headers: { Authorization: 'DeepL-Auth-Key ' + env.DEEPL_KEY, 'Content-Type': 'application/json' },
    body: JSON.stringify({ text: [text], source_lang: DEEPL[from], target_lang: to === 'en' ? 'EN-US' : DEEPL[to] }),
  });
  if (!r.ok) throw new Error('deepl ' + r.status);
  const j = await r.json();
  return j.translations && j.translations[0] && j.translations[0].text;
}

async function papago(env, text, from, to) {
  const r = await fetch('https://papago.apigw.ntruss.com/nmt/v1/translation', {
    method: 'POST',
    headers: { 'X-NCP-APIGW-API-KEY-ID': env.PAPAGO_ID, 'X-NCP-APIGW-API-KEY': env.PAPAGO_SECRET, 'Content-Type': 'application/json' },
    body: JSON.stringify({ source: from, target: to, text }),
  });
  if (!r.ok) throw new Error('papago ' + r.status);
  const j = await r.json();
  return j.message && j.message.result && j.message.result.translatedText;
}
