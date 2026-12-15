// Daftar sudut pandang kamera. Urutannya = urutan tombol, dan tombol angka 1-9 lalu 0 mengikuti urutan ini.
// position = letak kamera, target = titik yang dilihat (meter).
// Arah model: mihrab/kiblat di -Z (barat), pintu masuk di +Z (timur), lantai utama y = 3,2.
// "Kiri/kanan" pada deskripsi = dilihat dari depan.

/**
 * @typedef {Object} CameraView
 * @property {string} name        Teks tombol.
 * @property {'outdoor'|'indoor'} group
 * @property {number[]} position
 * @property {number[]} target
 * @property {string} title       Judul di panel Penjelasan.
 * @property {string} description
 * @property {number} [fov]       Default 50.
 * @property {boolean} [fixed]    true = jangan dimundurkan otomatis di layar sempit.
 */

/** @type {CameraView[]} */
export const CAMERA_VIEWS = [
  // ---- Luar ----
  {
    name: 'Perspektif', group: 'outdoor', position: [58, 38, 68], target: [0, 8, 6],
    title: 'Tampak keseluruhan',
    description: 'Ruang sholat utama berada di tengah, dinaungi atap tajuk dan dikelilingi teras. Pembagian area jamaah: laki-laki di lantai utama dan sisi kanan, perempuan di lantai 2 dan sisi kiri (dilihat dari depan).',
  },
  {
    name: 'Depan', group: 'outdoor', position: [0, 4.5, 58], target: [0, 5.5, 0],
    title: 'Tampak depan',
    description: 'Sisi depan adalah arah masuk. Dari sini, area terbuka di samping kiri untuk jamaah perempuan dan di samping kanan untuk jamaah laki-laki. Atap tajuk berbentuk limas khas Jawa, bukan kubah.',
  },
  {
    name: 'Samping kiri', group: 'outdoor', position: [-54, 3.8, 14], target: [-14, 5.6, -3],
    title: 'Samping kiri: area terbuka perempuan',
    description: 'Sisi kiri bangunan (dilihat dari depan). Ini adalah area terbuka bagi jamaah perempuan, berupa teras dan halaman samping yang bisa dipakai untuk sholat maupun berbagai aktivitas lain. Lantai 2 untuk jamaah perempuan berada di atas teras, dan pintu samping terlihat di dinding ruang sholat.',
  },
  {
    name: 'Samping kanan', group: 'outdoor', position: [54, 3.8, 14], target: [14, 5.6, -3],
    title: 'Samping kanan: area terbuka laki-laki',
    description: 'Sisi kanan bangunan (dilihat dari depan). Ini adalah area terbuka bagi jamaah laki-laki, berupa teras dan halaman samping yang bisa dipakai untuk sholat maupun berbagai aktivitas lain. Pintu samping terlihat di dinding ruang sholat.',
  },
  {
    name: 'Belakang', group: 'outdoor', position: [0, 20, -78], target: [0, 9, 0],
    title: 'Tampak belakang (sisi kiblat)',
    description: 'Sisi belakang adalah arah kiblat, tempat mihrab berada di bagian dalam. Dari sisi ini kiri dan kanan terbalik: area terbuka di samping kiri untuk jamaah laki-laki, dan di samping kanan untuk jamaah perempuan.',
  },
  {
    name: 'Atas', group: 'outdoor', position: [0, 125, 10.1], target: [0, 0, 10],
    title: 'Denah dari atas',
    description: 'Pandangan dari atas menunjukkan denah persegi ruang utama dan teras berbentuk U. Mihrab (arah kiblat) ada di bagian atas layar; sisi kiri layar adalah area jamaah perempuan dan sisi kanan area jamaah laki-laki.',
  },
  {
    name: 'Langit', group: 'outdoor', position: [92, 3, 6], target: [0, 40, 6], fixed: true, fov: 75,
    title: 'Masjid dan langit',
    description: 'Dilihat dari samping dengan lensa lebar: matahari dan bulan terbit di arah depan masjid (timur, kiri layar) dan terbenam di arah belakang (barat, kanan layar).',
  },

  // ---- Dalam ----
  {
    name: 'Ruang sholat', group: 'indoor', position: [0, 6.2, 8], target: [0, 6, -13],
    title: 'Ruang sholat utama (jamaah laki-laki)',
    description: 'Tempat sholat jamaah laki-laki di lantai utama. Interior menghadap kiblat, dengan mihrab di tengah dan lampu gantung di atasnya. Dinding samping dari kayu berukir dan berlubang untuk sirkulasi udara.',
  },
  {
    name: 'Mihrab', group: 'indoor', position: [3.5, 6, -3], target: [0, 5.5, -13.5],
    title: 'Mihrab dan mimbar',
    description: 'Mihrab adalah tempat imam memimpin sholat, menghadap kiblat. Mimbar di sebelahnya dipakai khatib untuk berkhutbah.',
  },
  {
    name: 'Lantai 2', group: 'indoor', position: [0, 9.4, 17], target: [0, 4.5, -10],
    title: 'Sudut pandang jamaah perempuan',
    description: 'Sudut pandang dari tempat sholat perempuan di lantai 2 (mezanin). Dari sini terlihat ruang utama, mihrab, dan lampu gantung di bawah, dengan pagar pembatas di tepi mezanin.',
  },
  {
    name: 'Lantai 2 samping', group: 'indoor', position: [-13, 9.2, 15.6], target: [0, 8, 13.6],
    title: 'Sudut pandang jamaah perempuan (samping)',
    description: 'Sudut pandang dari ujung tempat sholat perempuan di lantai 2, memandang sepanjang mezanin.',
  },
  {
    name: 'Langit-langit', group: 'indoor', position: [6, 5.5, 6], target: [0, 9.5, 0],
    title: 'Lampu gantung dan langit-langit',
    description: 'Lampu gantung berada tepat di tengah ruang sholat, dengan langit-langit atap tajuk berrangka kayu di atasnya. Rongga yang tinggi membantu udara panas naik.',
  },
];
