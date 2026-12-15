# Tur 3D Masjid Manarul Ilmi ITS

Situs tur 3D interaktif untuk model Blender Masjid Manarul Ilmi, Institut Teknologi Sepuluh Nopember, Surabaya.
Dibuat dengan [Three.js](https://threejs.org) tanpa build step: HTML, CSS, dan JavaScript (ES module) biasa.

## Menjalankan

```powershell
python scripts/serve.py
```

Buka <http://localhost:5174>. Opsi lain: `--port 8080`.
Jangan membuka `index.html` dengan klik dua kali: modul JavaScript dan model GLB tidak bisa dimuat lewat `file://`.
Butuh internet karena Three.js diambil dari CDN (lihat `importmap` di `public/index.html`).

## Fitur

- Sudut kamera Luar/Dalam dengan penjelasan tiap area (pintasan angka 1-9 dan 0).
- Saat dibuka, jam langsung mengikuti waktu Surabaya (WIB) dan berjalan 1:1; bisa dipercepat (sampai 240x) atau diketik manual. Tombol "Sesuai waktu Surabaya" mengembalikannya.
- Posisi matahari/bulan, warna langit, awan, dan lampu otomatis mengikuti jam dan jadwal sholat hari itu.
- Jadwal sholat Surabaya diambil dari API Aladhan (metode Kemenag RI), diperbarui otomatis tiap ganti hari, dan dihitung sendiri bila internet tidak tersedia. Adzan berbunyi saat waktunya tiba.
- Grafis ringan: kualitas rendah/sedang/tinggi, matikan pohon, bayangan, awan, matahari & bulan.
- Kamera tidak bisa menembus lantai; putar otomatis dengan kecepatan yang bisa diatur.
- Pintasan: `P` pengaturan, `C` sudut kamera, `I` penjelasan, `R` putar otomatis, `H` layar bersih.

## Struktur proyek

```
public/                      Semua yang disajikan ke browser
├─ index.html                Kerangka halaman dan importmap Three.js
├─ css/
│  ├─ base.css               Variabel warna, reset, tipografi
│  ├─ chrome.css             Judul, menu atas, toast
│  ├─ panels.css             Panel Pengaturan, Penjelasan, Sudut kamera
│  └─ loader.css             Layar pemuatan
├─ js/
│  ├─ main.js                Titik masuk: merangkai semua bagian
│  ├─ config/                Data murni (mudah diubah tanpa menyentuh logika)
│  │  ├─ camera-views.js     Daftar sudut kamera + teks penjelasan
│  │  ├─ location.js         Koordinat dan zona waktu masjid (Surabaya)
│  │  ├─ prayer-times.js     Daftar waktu sholat + format/baca jam
│  │  └─ quality-presets.js  Preset kualitas grafis
│  ├─ core/                  Mesin 3D
│  │  ├─ stage.js            Renderer, adegan, kamera, kontrol orbit, tanah
│  │  ├─ render-loop.js      Loop render sesuai kebutuhan + requestRender()
│  │  ├─ camera-director.js  Perpindahan sudut pandang dengan animasi
│  │  └─ model-loader.js     Memuat GLB, memisahkan pohon, menyiapkan bayangan
│  ├─ systems/               Sistem di dalam adegan 3D
│  │  ├─ environment.js      Matahari/bulan, warna langit, kabut, fasad untuk sky & lamps
│  │  ├─ sky.js              Sprite matahari, bola bulan, kubah awan (shader)
│  │  ├─ lamps.js            Cahaya lampu berbasis petak (grid) di shader
│  │  ├─ floor-guard.js      Mencegah kamera menembus lantai
│  │  └─ mesh-merge.js       Menggabungkan mesh untuk mengurangi draw call
│  ├─ services/              Logika tanpa DOM
│  │  ├─ clock.js            Jam simulasi + deteksi waktu sholat terlewati
│  │  ├─ adhan-player.js     Pemutar adzan
│  │  ├─ prayer-schedule.js  Jadwal sholat hari ini: cache -> hitungan -> API, diperbarui berkala
│  │  ├─ prayer-api.js       Klien API Aladhan (Kemenag)
│  │  ├─ prayer-calculator.js Hitungan astronomi waktu sholat (cadangan offline)
│  │  ├─ local-time.js       Waktu setempat di zona Asia/Jakarta
│  │  └─ storage.js          localStorage yang aman (kunci berawalan "mmi.")
│  └─ ui/                    Menghubungkan DOM dengan sistem di atas
│     ├─ dom.js, switch.js, toast.js
│     ├─ panels.js, camera-picker.js, shortcuts.js, loader-screen.js
│     └─ time-controls.js, adhan-controls.js, lamp-controls.js,
│        graphics-controls.js, auto-rotate-controls.js
└─ assets/
   ├─ models/masjid-manarul-ilmi.glb
   ├─ audio/adhan.ogg
   └─ textures/moon.jpg
scripts/serve.py             Server pengembangan lokal (tanpa cache)
```

Aturan dependensi: `config` dan `services` tidak mengenal DOM maupun Three.js; `core` dan `systems`
tidak menyentuh elemen HTML halaman; hanya `ui` yang membaca/menulis HTML. `main.js` satu-satunya tempat semuanya disambungkan.
Jika ada yang berubah dan perlu digambar ulang, panggil `requestRender()`.

## Mengubah isi

| Ingin mengubah | Buka |
|---|---|
| Sudut kamera dan penjelasannya | `public/js/config/camera-views.js` |
| Lokasi / kota / zona waktu | `public/js/config/location.js` |
| Preset kualitas grafis | `public/js/config/quality-presets.js` |
| Info "Tentang masjid" | `public/index.html` |
| Model | ganti `public/assets/models/masjid-manarul-ilmi.glb` (nama objek pohon harus berawalan `Tree`, material lantai `Lantai_Batu` / `Lantai_Atas_Keramik`, material lampu `Lampu_*`) |

## Catatan

- Model di repositori sudah dikompres dengan meshopt (157 MB -> 42 MB) karena GitHub menolak file di atas 100 MB.
  `model-loader.js` memasang decoder meshopt dan mengembalikan vertex ke Float32 setelah dimuat. Nama objek, material,
  dan UV tidak diubah. Untuk memperbarui model dari ekspor Blender baru:

  ```powershell
  npx @gltf-transform/cli meshopt model-mentah.glb public/assets/models/masjid-manarul-ilmi.glb --level medium
  ```

## Deploy ke Vercel

Situs ini statis (tanpa build). `vercel.json` sudah mengatur folder `public/` sebagai output dan cache aset.

1. Push repositori ke GitHub.
2. Di Vercel: **Add New > Project**, pilih repositori. Biarkan *Framework Preset* = Other; tidak perlu build/install command.
3. Deploy. Setelah itu setiap `git push` ke cabang utama otomatis ter-deploy ulang.

Jadwal sholat memanggil API Aladhan langsung dari browser pengunjung (mendukung CORS), jadi tidak butuh server tambahan.
- Jadwal sholat tidak lagi ditulis manual. Yang dikirim ke API hanya tanggal dan koordinat masjid; hasilnya disimpan di `localStorage` untuk hari itu.
- Pengaturan pengguna disimpan di `localStorage` dengan kunci berawalan `mmi.`.

## Kredit aset

- Adzan: rekaman "Adzan Bapak Sabiq, Pesantren Wali Barokah Kediri" (MP3 dari pemilik proyek). Noise dikurangi dengan
  spectral gating, jeda panjang dipendekkan, lalu disimpan sebagai Ogg Opus mono. Pastikan hak pakainya bila situs dipublikasikan.
- Foto bulan `moon.jpg`: `examples/textures/planets/moon_1024.jpg`, repo Three.js (tag r170).
- Informasi masjid: [situs resmi masjid, ITS](https://www.its.ac.id/masjid-manarul-ilmi/sejarah/).
