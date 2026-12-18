# Kamar Pas AR (versi web)

Foto kaos tidak disertakan di repo ini. Unduh sendiri lewat tautan di `assets/SUMBER.md`
ke folder `assets/` untuk memunculkan 5 baju foto; tanpa itu tersedia 5 baju gambar.

Coba baju virtual di browser. Kamera menyala, badan dideteksi (MediaPipe Pose),
baju digambar mengikuti bahu, badan, dan lengan. Ada 10 baju: 5 foto baju asli
(kaos hitam, putih, merah, lengan panjang hijau dan cokelat; sumber dan lisensi
di `assets/SUMBER.md`) dan 5 gambar (Kaos Garis, Batik Kawung, Kebaya Marun,
Hoodie Kunyit, Jaket Denim).

Perlu: Node.js dan internet (pendeteksi badan diunduh browser dari CDN).

## Menjalankan di laptop

Klik dua kali `Jalankan.bat` (atau `node server.mjs`), lalu buka
http://localhost:8080 di Chrome atau Edge dan izinkan kamera.

## Menjalankan di HP

1. HP dan laptop di Wi-Fi yang sama.
2. Klik dua kali `Jalankan-HP.bat`. Kalau Windows bertanya soal firewall,
   izinkan untuk jaringan privat.
3. Buka alamat `https://...:8443` yang tampil di jendela itu.
4. Browser HP akan memperingatkan sertifikat (dibuat sendiri di laptop).
   Pilih Lanjutan, lalu Lanjutkan.

Selama `Jalankan-HP.bat` menyala, orang lain di Wi-Fi yang sama juga bisa
membuka halamannya. Tutup jendelanya kalau sudah selesai.

## Saat presentasi

- Berdiri sekitar 1,5 sampai 2 meter, bahu sampai pinggang masuk gambar.
- Ganti baju: ketuk gantungan, atau tombol angka 1 sampai 9 dan 0.
- "Titik badan" menampilkan kerangka yang dideteksi.
- "Simpan foto" menyimpan gambar. "Atau pakai foto" kalau kamera bermasalah.
- Geser "Ukuran" kalau baju terlalu sempit atau longgar.

## Batasan

- Baju berupa gambar 2D: tidak berputar kalau badan menyamping.
- Satu orang saja.
- Tangan di depan dada bisa tertutup baju.

## Berkas

`photo.js` penekuk foto baju, `body.js` geometri badan, `garments.js` potongan dan detail baju, `fabric.js` tekstur kain, `app.js` kamera dan
tombol, `server.mjs` server lokal. Tes: `node --test test/*.test.mjs`
