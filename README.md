# Kamar Pas AR

Coba baju virtual: badan dideteksi dengan MediaPipe Pose, lalu baju ditempel mengikuti bahu, badan, dan lengan.

Coba versi web: https://lamiisu.github.io/kamar-pas-ar/

Video pembuatan versi Unity: [video/kamar-pas-unity.mp4](video/kamar-pas-unity.mp4)

| Folder | Isi |
|--------|-----|
| `unity/` | Versi Unity 6 (C#) |
| `web/` | Versi browser (JavaScript), lihat `web/README.md` |

## Menjalankan versi Unity

Dibuat dengan Unity 6000.0.84f1. Beberapa berkas pihak ketiga tidak disertakan dan perlu diambil sendiri:

1. Unduh `com.github.homuler.mediapipe-0.16.3.tgz` dari [MediaPipeUnityPlugin v0.16.3](https://github.com/homuler/MediaPipeUnityPlugin/releases/tag/v0.16.3).
2. Buka folder `unity/`, lalu Package Manager → `+` → Install package from tarball.
3. Salin `PackageResources/MediaPipe/pose_landmarker_lite.bytes` dari paket itu ke `Assets/Resources/`.
4. Unduh lima foto kaos (tautan di `web/assets/SUMBER.md`), simpan di `Assets/Resources/baju/` dengan nama
   `hitam.bytes`, `putih.bytes`, `merah.bytes`, `hijau.bytes`, `cokelat.bytes`.
5. Di adegan kosong, buat GameObject, pasang komponen `KamarPas`, lalu tekan Play.

Kolom `Foto Uji` (opsional) menerima berkas `.jpg` yang diberi akhiran `.bytes`, sebagai pengganti kamera.

## Status

- Versi Unity diuji di editor dengan foto contoh. Webcam dan build Android belum diuji.
- Versi web belum diuji dengan webcam dan HP asli.
- Baju berupa gambar 2D, untuk satu orang, dan tidak berputar saat badan menyamping.

## Kredit

- Deteksi pose: [MediaPipe](https://developers.google.com/mediapipe); plugin Unity: [homuler](https://github.com/homuler/MediaPipeUnityPlugin) (MIT)
- Foto kaos: Pixabay (nattyjeff, sumoncps)
- Musik dan efek suara di video: Pixabay (Sub_Clair, Universfield, SoundShelfStudio)
- Foto orang di video: contoh MediaPipe
