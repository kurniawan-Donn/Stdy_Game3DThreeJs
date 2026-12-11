# Changelog

Semua perubahan penting pada Meong Mayhem. Format mengikuti [Keep a Changelog](https://keepachangelog.com/id/1.1.0/), versi mengikuti [Semantic Versioning](https://semver.org/lang/id/).

## [1.0.1] — 2026-12-11

### Diperbaiki
- **Kardus di depan pemilik yang curiga:** sesuai GDD §12, masuk kardus di depan mata pemilik tidak lagi menyelamatkan meskipun pemilik belum mengejar. Status "ketahuan" kardus kini bertahan selama pemilik curiga, menyelidiki, atau mengejar, dan hilang saat ia kembali ke rutinitas tanpa melihat kardus (sebelumnya langsung hilang jika pemilik tidak sedang mengejar).
- **Merebut kursi tamu (Level 5):** selalu 20 Chaos tanpa bonus combo, sesuai GDD (sebelumnya bisa menjadi 30 dalam combo).
- `npm run balance` memperhitungkan kenakalan tanpa combo (Chaos maksimum Level 5: 1013 → 1003; ★★★ 900 tetap tercapai).

### Ditambahkan
- Uji headless otomatis di `tests/` (16 kelompok, 552 uji, deterministik dengan seed acak tetap), `npm test` dengan ringkasan per kelompok & durasi, dan GitHub Actions di setiap push & pull request ke `main`.

## [1.0.0] — 2026-11-27

Rilis pertama yang lengkap: tujuh level (Latihan, Level 1–5, Bonus), bisa dimainkan di PC dan HP lewat GitHub Pages.

### Ditambahkan
- **Audio lengkap (Fase 9.1):** 30 efek baru (langkah kucing/pemilik/tamu, mendarat, lompat tinggi, kolong, tidur & dengkur, gumaman, burung, tetesan atap bocor, dengung robot, UI, bintang hasil satu per satu, respawn); mixer Master/Efek/Suasana/Musik; suara posisional ringan (redam jarak, lowpass beda ruangan, pan); musik prosedural lobi, tenang saat main, dan tegang saat pemilik mengejar.
- **Penyeimbangan (Fase 9.2):** `npm run balance` (Chaos maksimum, perkiraan santai/mahir, toko) dan log playtest lokal (F3 → K/J, ekspor JSON).
- **Performa (Fase 9.3):** kualitas grafis **Otomatis** (bawaan baru) yang turun satu tingkat jika FPS < 45 selama 4 detik; profil semua level (±60 FPS, < 200 draw call); uji 20× ganti level tanpa kebocoran memori.
- **HP & tablet (Fase 9.4):** joystick analog, geser/cubit kamera, tombol Lompat/Lari/Endap/aksi (ikon & label kontekstual)/Meong/Pause; bantuan & latihan versi sentuh; layar penuh + kunci lanskap; anjuran lanskap; HUD layar kecil.
- **Aksesibilitas (Fase 9.5):** atur ulang semua tombol keyboard; kurangi getaran kamera; kurangi kilat & efek berkedip; ukuran teks HUD; mode ramah buta warna.
- **Rilis (Fase 9.6):** GitHub Pages (`.nojekyll`, path relatif), favicon & meta, README baru dengan screenshot, changelog ini.

### Diubah
- Ambang ★★/★★★ per level agar ★★★ bisa dicapai tanpa kalung lonceng: Deadline 560/700, Sore Hujan 608/720, Kedatangan Tamu 700/900. Target ★ tidak berubah.
- Pengaturan dibagi tab Umum / Suara / Kontrol / Aksesibilitas.
- Simpanan naik ke skema v3 (migrasi otomatis: volume lama → Master, musik mati → volume Musik 0).
- Input gameplay lewat lapisan aksi (`actionDown/actionPressed`), bukan kode tombol langsung.

## [0.9.0] — 2026-11-27

### Ditambahkan
- Level Bonus **Minggu Bersih-bersih**: pemilik bersih-bersih ruangan demi ruangan dan membereskan kekacauan, robot menyedot serpihan, kemoceng, pakaian bersih, keranjang cucian, musik speaker.
- Level 5 **Kedatangan Tamu**: tamu yang mengelus & mengadu, kunjungan berdua, empat kenakalan tamu.
- Level 4 **Malam Hari**: pemilik tidur, meter terbangun, senter, matahari terbit.
- Level 3 **Sore Hujan**: hujan, petir, jejak kaki basah, ember.
- Latihan (Level 0) bertahap.

## [0.8.0] — 2026-11-27

### Ditambahkan
- Lobi 3D, kustomisasi 7 kucing & 4 aksesoris, panel Pengaturan, simpanan berversi.
- Sistem level data-driven, Level 2 **Deadline** (rapat video), alur lobi/pause/hasil.

## [0.5.0] — 2026-11-26

### Ditambahkan
- Rumah 14 × 10 m dengan loop kejar-kejaran, rute atas, dan kolong.
- Kardus, kolong sembunyi, menumpang robot vacuum, bola benang, catnip, tingkah kucing (loaf, tidur di sinar matahari).
- Pemilik rumah dengan AI (rutinitas, navigasi A*, penglihatan, pendengaran, meter curiga), alur KETAHUAN & nyawa.
- Kamera orbit dengan spring arm, skala dunia nyata.
- Kenakalan, Chaos, combo, timer level, layar hasil; kontrol kucing lengkap (lari, mengendap, stamina, meong).

## [0.1.0] — 2026-11-25

### Ditambahkan
- Prototipe awal *Coin Rush 3D*, lalu dipecah menjadi ES modules sebagai dasar *Meong Mayhem*.

[1.0.1]: https://github.com/kurniawan-Donn/Stdy_Game3DThreeJs/releases/tag/v1.0.1
[1.0.0]: https://github.com/kurniawan-Donn/Stdy_Game3DThreeJs/releases/tag/v1.0.0
