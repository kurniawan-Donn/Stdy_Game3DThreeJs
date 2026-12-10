# 🐱 Meong Mayhem

**Game stealth-chaos 3D di browser.** Kamu adalah kucing yang ditinggal di rumah bersama pemiliknya yang sedang bekerja dari rumah. Kumpulkan poin **Chaos** dengan berbuat nakal sebelum waktu habis, tanpa dipergoki pemilik.

### ▶️ [Main sekarang](https://kurniawan-donn.github.io/Stdy_Game3DThreeJs/)

Bisa dimainkan di **PC** (keyboard + mouse) dan **HP/tablet** (kontrol sentuh). Tanpa instalasi, tanpa build tool, tanpa aset eksternal: semua model, tekstur, suara, dan musik dibuat secara prosedural.

![Kucing menjatuhkan gelas sambil menatap kamera](screenshot/level1-gelas.jpg)

| Lobi & kustomisasi | Sore Hujan | Minggu Bersih-bersih | Kontrol sentuh di HP |
|---|---|---|---|
| ![Lobi](screenshot/lobi.jpg) | ![Level 3](screenshot/level3-hujan.jpg) | ![Level Bonus](screenshot/bonus-bersih.jpg) | ![HP](screenshot/hp-sentuh.png) |

---

## ✨ Fitur

- 🏠 **Rumah 14 × 10 m** ([denah](docs/denah.md)): ruang tamu, dapur + ruang makan, lorong gelap, kamar tidur, kamar mandi, dan ruang kerja, lengkap dengan loop kejar-kejaran, rute atas perabot, dan kolong untuk sembunyi
- 🐈 **Kucing** yang bisa jalan, lari, mengendap, lompat (biasa & tinggi), mengeong, menumpang robot vacuum, tidur di sinar matahari, dan sembunyi di kardus
- 😼 **Kenakalan:** dorong gelas sampai pecah (sambil menatap kamera), tumpahkan tisu, cakar sofa, injak remote, gulingkan pot, curi ikan, tarik tisu toilet, dan kenakalan khusus tiap level
- 👀 **Pemilik dengan AI:** rutinitas harian, penglihatan (kerucut pandang, line-of-sight, area gelap), pendengaran, meter curiga **?** → **!**, mengejar, memeriksa kolong
- 🔥 **Chaos & combo** ×1,5 untuk kenakalan beruntun, rating ★★★, tabungan Chaos
- 🎨 **Kustomisasi:** 7 kucing dan 4 aksesoris (kalung lonceng: Chaos ×1,2 tapi langkah berbunyi; kucing hitam lebih sulit terlihat di area gelap)
- 🔊 **Audio prosedural lengkap:** efek suara untuk semua aksi, suara posisional (redam jarak & beda ruangan), suasana (burung, hujan, jangkrik), musik tenang yang berubah tegang saat dikejar, mixer 4 volume
- 📱 **Kontrol sentuh:** joystick analog, geser untuk kamera, tombol aksi yang ikonnya berganti sesuai konteks
- ♿ **Aksesibilitas:** atur ulang semua tombol, kurangi getaran kamera, kurangi kilat & efek berkedip, ukuran teks HUD, mode ramah buta warna
- ⚡ **Ringan:** 60 FPS di laptop biasa, kualitas grafis **Otomatis** yang turun sendiri jika FPS rendah
- 💾 **Progres tersimpan** di browser (tabungan, bintang, item, pengaturan)

## 🗺️ Level

| Level | Durasi | Target | Inti |
|---|---|---|---|
| 0 · Latihan | — | — | Belajar bergerak, melompat, berbuat nakal, dan bersembunyi |
| 1 · Senin Pagi | 4 menit | 300 | Hari kerja biasa: pemilik sibuk di laptop |
| 2 · Deadline | 4 menit | 400 | Pemilik sering menoleh dan dua kali rapat video: jangan berisik saat rapat! |
| 3 · Sore Hujan | 4,5 menit | 450 | Kilat menyingkap, guntur menutupi suara, awas jejak kaki basah |
| 4 · Malam Hari | 5 menit | 350 | Pemilik tidur; suara membangunkannya, ia datang membawa senter |
| 5 · Kedatangan Tamu | 5 menit | 500 | Tamu ingin mengelusmu dan suka mengadu ke pemilik |
| ★ BONUS · Minggu Bersih-bersih | 5 menit | 400 | Pemilik merapikan setiap kekacauan yang ia lihat. Bikin berantakan lagi untuk bonus "Lho, kok?!" |

Level berikutnya terbuka setelah level sebelumnya mendapat minimal ★. Capai target untuk ★; ★★ dan ★★★ untuk Chaos yang lebih tinggi (lihat [GDD §4](docs/GDD.md)).

## 🎮 Kontrol

### Keyboard & mouse (bisa diatur ulang di Pengaturan → Kontrol)

| Tombol | Aksi |
|---|---|
| `W` `A` `S` `D` / panah | Gerak (relatif kamera) |
| `Spasi` | Lompat · turun dari robot |
| `Shift` + `Spasi` | Lompat tinggi (pakai stamina) |
| `Shift` (tahan) | Lari: cepat tapi berisik |
| `C` (tahan) | Mengendap: pelan, senyap, profil rendah |
| `E` | Berbuat nakal / interaksi (kardus, menggigit, …) · tahan di sinar matahari = tidur |
| `Q` | Mengeong (pengalih, cooldown 8 detik) |
| Mouse | Putar kamera (klik layar untuk mengunci mouse, `Esc` melepas) · roda = zoom |
| `P` | Pause |
| `H` | Bantuan kontrol |
| `Enter` | Lewati pembuka (Level 5) |

### Layar sentuh (HP & tablet)

| Kontrol | Aksi |
|---|---|
| Joystick kiri | Gerak; dorong sedikit = mengendap |
| Geser jari di sisi kanan | Putar kamera · cubit = zoom |
| **Lompat** | Lompat (sambil menahan **Lari** = lompat tinggi) |
| **Lari** (tahan) · **Endap** (nyala/mati) | Mode gerak |
| Tombol aksi (ikon berganti) | Berbuat nakal / kardus / tidur (tahan) |
| **Meong** · **Ⅱ** | Mengeong · pause |

Disarankan memegang HP dalam posisi **lanskap**. Saat mulai main, game masuk layar penuh jika browser mengizinkan.

**Aturan singkat:** setiap objek hanya bisa dinakali sekali per level. Jangan sampai dipergoki: **?** berarti curiga, **!** berarti mengejar. Tertangkap = **KETAHUAN!**, nyawa −1 (total 3). Mengendap, perabot, kolong, kardus, dan area gelap membantumu bersembunyi.

## 🚀 Menjalankan secara lokal

Game memakai ES modules, jadi harus dijalankan lewat server lokal (membuka `index.html` langsung dari file tidak akan berjalan).

```bash
git clone https://github.com/kurniawan-Donn/Stdy_Game3DThreeJs.git
cd Stdy_Game3DThreeJs
npm start            # = npx serve .  → buka http://localhost:3000
```

Tanpa Node.js: `python -m http.server 8000`, lalu buka `http://localhost:8000`.

> Three.js dimuat dari CDN (jsDelivr), jadi butuh koneksi internet.

**Untuk pengembang:**
- `F3` = overlay debug (radius suara, kerucut pandang, jalur A*, status audio). Dengan F3 terbuka: `K` = log playtest nyala/mati, `J` = unduh log (JSON).
- `npm run balance` = analisis Chaos maksimum & perkiraan santai/mahir per level.
- `?debug` di URL = akses `window.__meongCtx` dari konsol; `?touch` = paksa kontrol sentuh di PC.
- Arsitektur & aturan kode: [CLAUDE.md](CLAUDE.md). Desain lengkap: [docs/GDD.md](docs/GDD.md).

## 🧰 Teknologi

- [Three.js](https://threejs.org/) r128 untuk rendering 3D (satu lampu berbayangan, geometri statis digabung)
- JavaScript (vanilla, ES modules), HTML, dan CSS — tanpa build tool
- Tekstur prosedural dengan Canvas API
- Efek suara, suara posisional, dan musik sintetis dengan Web Audio API
- Fisika benda, navigasi A*, dan persepsi AI buatan sendiri (tanpa library)

## 📁 Struktur proyek

```
├── index.html        # Canvas, UI, importmap Three.js
├── css/style.css     # Gaya UI (termasuk kontrol sentuh & aksesibilitas)
├── docs/             # GDD (desain + peta pengembangan) & denah rumah
├── tools/balance.mjs # Analisis penyeimbangan (npm run balance)
├── js/
│   ├── main.js       # Entry point & game loop
│   ├── config.js     # Semua angka penyetelan
│   ├── levels/       # Satu file data per level
│   ├── core/         # Renderer, input, state, kamera, audio, simpanan, pengaturan
│   ├── world/        # Rumah, perabot, lampu, cuaca, lobi 3D
│   ├── entities/     # Kucing, pemilik, tamu, robot, objek kenakalan
│   ├── systems/      # Fisika, Chaos, level, persepsi, suara, bersih-bersih, …
│   └── ui/           # HUD, menu, pengaturan, kontrol sentuh, overlay debug
└── screenshot/       # Gambar untuk README
```

## 🙏 Kredit

- **Desain & arahan:** kurniawan-Donn
- **Pengembangan:** dimulai sebagai prototipe *Coin Rush 3D* bersama Antigravity (model Gemini 4 Hydrogen Medium), lalu dikembangkan menjadi *Meong Mayhem* bersama [Claude Code](https://claude.com/claude-code) (Anthropic) mengikuti [GDD](docs/GDD.md)
- **Library:** [Three.js](https://threejs.org/) (MIT) dari CDN [jsDelivr](https://www.jsdelivr.com/)
- Semua model, tekstur, suara, dan musik dibuat secara prosedural di dalam kode

Riwayat versi: [CHANGELOG.md](CHANGELOG.md).

## 🐞 Masalah umum

| Masalah | Solusi |
|---|---|
| Layar kosong / hitam | Jalankan lewat server (bukan `file://`), pastikan internet aktif (Three.js dari CDN), lalu cek Console (`F12`) |
| Tidak ada suara | Klik atau ketuk layar dulu; browser baru mengizinkan audio setelah ada interaksi. Cek juga Pengaturan → Suara |
| FPS rendah | Pengaturan → Umum → Kualitas grafis **Otomatis** atau **Rendah** |
| Kilat / getaran tidak nyaman | Pengaturan → Aksesibilitas |
| Ingin mulai dari awal | Pengaturan → Umum → **Hapus Progres** |
