# Memasang perantara DeepL / Papago (gratis, ±10 menit)

Perantara ini menyimpan kunci API Anda di Cloudflare, sehingga kunci tidak pernah tampil di halaman web.
DeepL dan Papago tidak bisa dipanggil langsung dari browser, jadi langkah ini wajib bila ingin memakainya.

## 1. Siapkan kunci (pilih salah satu atau keduanya)
- **DeepL:** daftar "DeepL API Free" di deepl.com, lalu salin *Authentication Key* (berakhiran `:fx`).
- **Papago:** di console.ncloud.com daftarkan *Application* dan pilih layanan Papago Translation. Salin *Client ID* dan *Client Secret*.
  Atur batas pemakaian harian/bulanan di konsol agar biaya tidak membengkak.

## 2. Buat Worker
1. Masuk ke dash.cloudflare.com (akun gratis) → **Workers & Pages** → **Create** → **Create Worker** → **Deploy**.
2. Klik **Edit code**, hapus isinya, tempel seluruh isi `worker.js`, lalu **Deploy**.

## 3. Isi pengaturan
Di Worker tersebut buka **Settings → Variables and Secrets**, lalu tambahkan:

| Nama | Jenis | Isi |
|---|---|---|
| `ALLOWED_ORIGIN` | Text | `https://NAMAANDA.github.io` (alamat situs saja, tanpa `/alkitab/` dan tanpa garis miring di akhir) |
| `DEEPL_KEY` | Secret | kunci DeepL (boleh dikosongkan) |
| `PAPAGO_ID` | Secret | Client ID Papago (boleh dikosongkan) |
| `PAPAGO_SECRET` | Secret | Client Secret Papago (boleh dikosongkan) |
| `MAX_CHARS` | Text | opsional, batas huruf per permintaan (bawaan 600) |

## 4. Sambungkan ke aplikasi
1. Salin alamat Worker (berbentuk `https://nama.akun.workers.dev`).
2. Di aplikasi: **📚 Belajar → Versi → Penerjemah DeepL / Papago**, tempel alamatnya, tekan **Simpan**, lalu **Tes**.
3. Hasilnya muncul di popup kata (kata di luar kamus) dan lewat tombol **🌐 Terjemahkan ayat**.

## Keamanan dan biaya
- Hanya situs di `ALLOWED_ORIGIN` yang diizinkan browser. Program non-browser masih bisa memalsukan asal permintaan, jadi pasang
  **Security → WAF → Rate limiting rules** di Cloudflare dan batasi pemakaian di DeepL/Papago.
- DeepL Free berhenti sendiri saat kuota bulanan habis. Papago berbayar per huruf, jadi pakai batas di konsolnya.
- Hasil di-cache 30 hari, jadi teks yang sama tidak memakai kuota dua kali.
- Pasangan Korea ↔ Indonesia di Papago bisa gagal. Jika begitu, hasil DeepL tetap tampil.
