# CemalCemil — Panduan jajan di sekitar USU

Website direktori UMKM kuliner (15 UMKM) di sekitar Universitas Sumatera Utara.
Dibuat oleh Kelompok 1, Sistem Informasi Manajemen, FEB USU.

## Halaman

| File | Isi |
|---|---|
| `index.html` | Beranda: pencarian, statistik, UMKM yang sedang buka, rekomendasi, ulasan terbaru |
| `jelajah.html` | Cari & filter semua menu (kategori, budget, lagi buka, favorit, urutan) |
| `umkm.html#<id>` | Detail satu UMKM: info, jam buka, menu, ulasan, tombol WhatsApp/Maps |
| `acak.html` | Acak menu sesuai budget |
| `ulasan.html` | Semua ulasan + formulir ulasan |
| `tentang.html` | Tentang CemalCemil + formulir usulan UMKM baru |
| `menu.html` | Alamat lama, otomatis dialihkan ke `jelajah.html` |

Foto UMKM ada di `assets/umkm/` (daftar nama file: `assets/umkm/NAMA-FOTO.txt`).
15 foto untuk 9 UMKM baru diambil dari Laporan Akhir (Lampiran 2). Foto 6 UMKM pertama
sementara diambil dari website lama sampai file-nya ditaruh di folder ini. Kalau foto tidak ada,
otomatis muncul ilustrasi.

Data: 15 UMKM dan 141 menu (6 UMKM website lama + 9 mitra baru dari Tabel 3.3–3.5 laporan).
Menu tanpa harga tampil "Tanya harga"; UMKM tanpa jam buka tampil "Jam buka belum dicatat".

Panduan langkah demi langkah untuk meng-online-kan website ada di dokumen
"Panduan Online-kan Website CemalCemil (Gratis)".

## Database (Supabase)

| Tabel | Isi | Siapa yang bisa apa |
|---|---|---|
| `umkm` | Data UMKM (alamat, jam buka, kontak, rating tim) | Publik: baca saja |
| `menu_items` | Menu & harga tiap UMKM | Publik: baca saja |
| `ulasan` | Ulasan pengunjung (rasa, harga, pelayanan, komentar) | Publik: baca & kirim; hapus hanya ulasan sendiri |
| `usulan_umkm` | Usulan UMKM baru dari pengunjung | Publik: kirim saja; dibaca tim lewat dashboard |
| `ringkasan_ulasan` (view) | Rata-rata nilai tiap UMKM, untuk laporan | Hanya tim (dashboard) |

Favorit dan keranjang disimpan di browser masing-masing pengunjung (tidak perlu login).

### Cara menghubungkan (±10 menit, gratis)

1. Buka https://supabase.com, daftar/masuk, lalu **New project**.
   Nama bebas (misalnya `cemalcemil`), region **Southeast Asia (Singapore)**, buat password database dan simpan.
2. Setelah project jadi, buka **SQL Editor → New query**, tempel seluruh isi
   `supabase/schema.sql`, lalu tekan **Run**. Hasilnya harus "Success".
   Ini membuat semua tabel, keamanan, fungsi, dan mengisi 6 UMKM + 85 menu.
3. Buka **Project Settings → API** (atau tombol **Connect**). Salin:
   - **Project URL** → isi `SUPABASE_URL` di `assets/js/config.js`
   - kunci **anon public** / **publishable** → isi `SUPABASE_ANON_KEY`
   Jangan pernah memakai kunci `service_role` / `secret` di website.
4. Commit & push ke GitHub. Vercel akan deploy otomatis.
5. Buka website → di footer harus tertulis
   *"Data dan ulasan tersimpan di database CemalCemil."*

Selama `config.js` masih kosong, website tetap jalan dalam **mode demo**
(data dari `assets/js/data.js`, ulasan hanya tersimpan di browser).

### Mengelola data

- **Tambah/ubah UMKM atau harga:** Supabase → **Table Editor** → `umkm` / `menu_items`.
  - `hari`: hari buka, `0`=Minggu … `6`=Sabtu, contoh `{1,2,3,4,5}` untuk Senin–Jumat.
  - `jam_buka` / `jam_tutup`: jam desimal, `9.5` = 09.30.
  - `ilustrasi`: salah satu dari `bowl, skewer, cireng, noodle, matcha, tea`.
  - `aktif = false` untuk menyembunyikan UMKM tanpa menghapusnya.
- **Melihat usulan UMKM baru:** tabel `usulan_umkm`; ubah `status` menjadi `dicek` / `ditambahkan` / `ditolak`.
- **Menghapus ulasan yang tidak pantas:** tabel `ulasan`, hapus barisnya.
- **Rekap nilai untuk laporan:** SQL Editor → `select * from ringkasan_ulasan;`

Catatan: menjalankan ulang `schema.sql` akan mengembalikan data UMKM & menu ke versi di file
(tabel ulasan dan usulan tidak tersentuh). Kalau data sudah diedit lewat dashboard,
jangan jalankan ulang bagian SEED.
