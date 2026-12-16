# Penjelasan Kode: Tur 3D Masjid Manarul Ilmi

Dokumen ini menjelaskan isi kode, bukan hanya fungsi tiap file. Setiap bagian memuat potongan kode asli lalu penjelasannya.
Urutannya mengikuti alur program: titik masuk, mesin 3D, sistem di dalam adegan, layanan (jam dan jadwal), lalu UI.

## Daftar isi
1. [Alur program dari awal sampai tampil](#1-alur-program)
2. [`main.js`](#2-mainjs)
3. [`core/`: stage, render-loop, camera-director, model-loader](#3-core)
4. [`systems/`: environment, sky, lamps, floor-guard, mesh-merge](#4-systems)
5. [`services/`: clock, jadwal sholat, adzan, storage](#5-services)
6. [`ui/`](#6-ui)
7. [`config/`](#7-config)
8. [Istilah yang perlu dihafal](#8-istilah)

---

## 1. Alur program

1. Browser membaca `index.html`. Di dalamnya ada `importmap` yang memetakan nama `'three'` ke file di CDN, dan `<script type="module" src="js/main.js">`.
2. `main.js` dijalankan dari atas ke bawah: membuat panggung 3D, lingkungan, kamera, UI, jam, lalu memulai loop render dan memuat model GLB.
3. Setiap frame (±60 kali/detik), loop memanggil `clock.update()`, `director.update()`, `controls.update()`. Layar hanya digambar bila ada yang berubah.
4. Saat jam berubah, `onHourChange` menggerakkan matahari, langit, lampu, dan label jam.

---

## 2. `main.js`

```js
const schedule = createPrayerSchedule({ location: MOSQUE_LOCATION, onChange: onScheduleChanged });
const INITIAL_HOUR = getLocalNow(MOSQUE_LOCATION.timeZone).hour;
```
Jadwal sholat dibuat paling awal karena `environment` dan `lamps` membutuhkannya. `INITIAL_HOUR` adalah jam Surabaya sekarang dalam bentuk desimal (14,5 = 14.30).
`onScheduleChanged` boleh dirujuk sebelum didefinisikan karena fungsi biasa di-*hoist* (diangkat), dan baru dipanggil nanti secara asinkron.

```js
const stage = createStage($('scene'));
const floorGuard = createFloorGuard();
const environment = createEnvironment({ scene: stage.scene, renderer: stage.renderer, schedule, onChange: requestRender });
const director = createCameraDirector({ camera: stage.camera, controls: stage.controls, views: CAMERA_VIEWS, floorGuard });
```
Pola yang dipakai di seluruh proyek adalah *dependency injection*: tiap modul menerima apa yang dibutuhkannya lewat parameter, tidak saling mengimpor secara tersembunyi. Contoh: `director` tidak tahu cara kerja lantai, ia hanya diberi objek yang punya `sync()`.

```js
const clock = createClock({
  initialHour: INITIAL_HOUR,
  getAdhanTimes: () => schedule.adhanTimes,
  onHourChange(hour) {
    timeControls.renderHour(hour);
    environment.setHour(hour);
    lamps.applyForHour(hour);
    requestRender();
  },
  onPrayerPassed: (prayer) => adhan.play(prayer.label),
});
```
`clock` tidak tahu apa-apa soal 3D atau HTML. Ia hanya memanggil *callback*. Jadi satu perubahan jam menggerakkan empat hal sekaligus lewat satu fungsi. `getAdhanTimes` berupa fungsi (bukan array) supaya selalu membaca jadwal hari ini yang terbaru.

```js
timeControls.syncToRealTime();
setInterval(() => { if (schedule.refresh()) onScheduleChanged(); }, SCHEDULE_CHECK_MS);
```
Jam langsung disetel ke waktu nyata dan berjalan 1:1. Tiap menit jadwal dicek, dan bila tanggal berganti jadwal baru dimuat.

```js
loadMosqueModel(MODEL_URL, loader.setProgress)
  .then((root) => {
    const { building, trees } = prepareMosque(root, { environment, floorGuard });
    stage.scene.add(building, trees);
    ...
    loader.hide();
  })
  .catch(...)
```
Model dimuat secara asinkron (`Promise`). Selama memuat, loop render sudah berjalan sehingga langit dan matahari sudah tampil. Bila gagal, pesan kesalahan ditampilkan di layar pemuatan.

---

## 3. `core/`

### 3.1 `stage.js`: panggung 3D

```js
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
```
Renderer menggambar ke elemen `<canvas>`. Pixel ratio dibatasi 1,5 agar layar beresolusi sangat tinggi tidak membuat GPU kewalahan.

```js
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.shadowMap.autoUpdate = false;
```
- *Tone mapping* memetakan cahaya HDR yang bisa sangat terang ke rentang layar 0–1 secara halus. ACES memberi tampilan seperti film.
- `PCFSoftShadowMap` melembutkan tepi bayangan dengan merata-ratakan beberapa sampel.
- `autoUpdate = false`: peta bayangan tidak dihitung tiap frame. Bangunan tidak bergerak, jadi cukup dihitung ulang saat diminta (`needsUpdate = true`). Ini penghematan besar.

```js
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
```
`RoomEnvironment` adalah ruangan virtual berlampu. `PMREMGenerator` mengubahnya menjadi peta pantulan yang diburamkan bertingkat. Material PBR memakainya untuk pantulan dan cahaya sekitar, sehingga logam dan kaca tidak tampak mati.

```js
const camera = new THREE.PerspectiveCamera(50, 1, 0.1, 1000);
```
Argumennya: sudut pandang vertikal 50°, rasio aspek (diperbarui saat `resize`), batas dekat 0,1 dan batas jauh 1000. Objek di luar rentang itu tidak digambar.

```js
const controls = new OrbitControls(camera, canvas);
controls.enableDamping = true;
controls.maxDistance = 220;
controls.maxPolarAngle = Math.PI * 0.95;
```
`OrbitControls` mengorbit kamera mengelilingi sebuah target. *Damping* memberi efek meluncur. `maxPolarAngle` membatasi seberapa jauh kamera boleh menunduk ke bawah.

```js
const ground = new THREE.Mesh(new THREE.CircleGeometry(400, 64), new THREE.MeshStandardMaterial({ color: 0x7d9367, roughness: 1 }));
ground.rotation.x = -Math.PI / 2;
ground.position.y = -0.02;
```
Tanah adalah lingkaran radius 400 m. `CircleGeometry` berdiri tegak secara bawaan, jadi diputar −90° pada sumbu X agar rebah. Posisinya sedikit di bawah nol agar tidak "berebut" dengan lantai model di y=0 (*z-fighting*).

```js
function resize() {
  renderer.setSize(window.innerWidth, window.innerHeight, false);
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  requestRender();
}
```
Saat jendela berubah ukuran, ukuran kanvas dan rasio aspek kamera diperbarui. `updateProjectionMatrix()` wajib dipanggil setelah mengubah properti kamera agar matriks proyeksi dihitung ulang.

### 3.2 `render-loop.js`: render sesuai kebutuhan

```js
let dirty = true;
export function requestRender() { dirty = true; }

renderer.setAnimationLoop(() => {
  update();
  const moved = controls.update();
  const animating = isAnimating();
  floorGuard.follow(camera, moved && !animating);
  if (!moved && !animating && !dirty) return;
  beforeRender(camera);
  renderer.render(scene, camera);
  dirty = false;
});
```
- `setAnimationLoop` memanggil fungsi tiap frame (memakai `requestAnimationFrame`).
- `controls.update()` mengembalikan `true` bila kamera bergerak. Jadi layar hanya digambar bila: kamera bergerak, kamera sedang animasi pindah sudut, atau ada yang memanggil `requestRender()`.
- Bila tidak ada perubahan, fungsi langsung `return` dan GPU tidak bekerja. Inilah yang membuat laptop tetap dingin saat tampilan diam.
- `floorGuard.follow` dipanggil setelah kontrol berjalan dan sebelum gambar, supaya posisi kamera sudah dikoreksi saat digambar.

### 3.3 `camera-director.js`: perpindahan sudut kamera

```js
const ease = (t) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2);
```
Fungsi *easeInOutCubic*: pelan di awal, cepat di tengah, pelan di akhir. `t` berjalan 0→1 dan hasilnya juga 0→1.

```js
function resolvePose(view) {
  ...
  if (!view.fixed && position.distanceTo(target) > 40 && camera.aspect < 1.3) {
    position.sub(target).multiplyScalar(Math.min(1.3 / camera.aspect, 2.2)).add(target);
  }
}
```
Di layar sempit (rasio aspek kecil) bangunan terpotong. Untuk kamera luar, vektor dari target ke kamera diperpanjang sehingga kamera mundur. Pola `sub(target) ... add(target)` memindahkan titik asal ke target, menskalakan, lalu mengembalikannya.

```js
transition = { startedAt: performance.now(), fromPosition: camera.position.clone(), ..., position, target, fov };
```
Saat `select()` dipanggil, kondisi awal disimpan (di-*clone* karena vektor kamera terus berubah) beserta tujuan.

```js
const t = Math.min(1, (performance.now() - transition.startedAt) / TRANSITION_MS);
const k = ease(t);
camera.position.lerpVectors(transition.fromPosition, transition.position, k);
controls.target.lerpVectors(...);
camera.fov = THREE.MathUtils.lerp(transition.fromFov, transition.fov, k);
camera.updateProjectionMatrix();
```
Tiap frame dihitung seberapa jauh animasi berjalan, lalu posisi, target, dan sudut pandang diinterpolasi linear (`lerp`) dengan faktor yang sudah di-*ease*.

```js
controls.addEventListener('start', () => { transition = null; });
```
Bila pengguna mulai menyeret kamera, animasi dibatalkan agar tidak "melawan" tangan pengguna.

### 3.4 `model-loader.js`

```js
new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).load(url, onLoad, onProgress, onError);
```
`GLTFLoader` membaca file GLB. Decoder meshopt dipasang karena model dikompres. Callback `onProgress` mengisi bar pemuatan.

```js
function toFloat32Attributes(root) { ... floats[i*itemSize+k] = attribute.getComponent(i, k) ... }
```
Kompresi menyimpan posisi dan normal sebagai bilangan bulat 16 atau 8 bit. Penggabung mesh dan floor guard butuh `Float32Array`. `getComponent` mengembalikan nilai yang sudah ternormalisasi, lalu disalin ke array float baru. `Set done` menghindari mengonversi geometri yang dipakai bersama dua kali.

```js
const TREE_NAME = /^Tree/i;
for (const child of [...root.children]) if (TREE_NAME.test(child.name)) trees.add(child);
```
Objek berawalan "Tree" dipindahkan ke `Group` terpisah. Salinan array (`[...root.children]`) dipakai karena `trees.add(child)` mencabut anak dari `root` selama perulangan.

```js
environment.registerModel(root);
floorGuard.registerModel(root);
...
mergeMeshes(root);
mergeMeshes(trees);
```
Urutan penting: posisi lampu dan material lantai dibaca **sebelum** mesh digabung, karena setelah digabung tiap lampu tidak lagi berupa objek tersendiri.

```js
object.castShadow = !object.material.transparent;
object.receiveShadow = true;
```
Kaca (transparan) tidak membuat bayangan, tetapi semua permukaan boleh menerimanya.

---

## 4. `systems/`

### 4.1 `environment.js`: matahari, langit, cahaya

```js
const dayHour = hour < sunrise ? hour + 24 : hour;
const angle = ((dayHour - sunrise) / (sunset - sunrise)) * Math.PI;
const height = Math.sin(angle);
```
Jam dipetakan ke sudut 0 sampai π antara terbit dan terbenam. `sin(angle)` menjadi ketinggian matahari: 0 di ufuk, 1 di puncak, negatif di malam hari. Untuk jam sebelum terbit, `+24` menganggapnya lanjutan malam kemarin sehingga tidak melompat.

```js
const brightness = THREE.MathUtils.smoothstep(height, -0.15, 0.4);
const dusk = Math.max(0, 1 - Math.abs(height) / 0.4);
skyColor.copy(SKY_COLORS.night).lerp(SKY_COLORS.day, brightness).lerp(SKY_COLORS.dusk, dusk * 0.8);
```
- `smoothstep` mengubah ketinggian menjadi kecerahan 0–1 yang halus.
- `dusk` bernilai tinggi hanya saat matahari dekat ufuk (|height| kecil). Itu momen langit jingga.
- Warna langit dicampur bertahap: malam → siang menurut kecerahan, lalu → jingga menurut `dusk`.

```js
direction.set(-0.65, 0.8 * height, Math.cos(angle)).normalize();
```
Arah matahari berupa vektor satuan. Sumbu Z mengikuti `cos(angle)`: matahari terbit di +Z (timur), terbenam di −Z (barat), sesuai orientasi model. Komponen X tetap −0,65 agar matahari condong ke selatan, tidak tepat di atas kepala.

```js
if (height > -0.02) {
  sun.position.set(direction.x, Math.max(direction.y, 0.08), direction.z).setLength(LIGHT_DISTANCE);
  sun.intensity = 2.4 * smoothstep(height, -0.02, 0.35);
} else {
  sun.position.set(direction.x, Math.max(-direction.y, 0.08), -direction.z)...   // cahaya bulan
  sun.intensity = 0.35 * smoothstep(-height, 0.02, 0.3);
}
```
Satu `DirectionalLight` dipakai bergantian: siang sebagai matahari (terang, hangat), malam sebagai bulan (redup, kebiruan, arahnya dibalik). `Math.max(..., 0.08)` menjaga cahaya tidak turun di bawah ufuk.

```js
hemisphere.intensity = 0.18 + 0.72 * brightness;
scene.environmentIntensity = 0.1 + 0.45 * brightness;
invalidateShadows();
```
Cahaya sekitar ikut meredup di malam hari. Karena posisi matahari berubah, bayangan ditandai perlu dihitung ulang.

```js
setShadowMapSize(pixels) {
  sun.shadow.mapSize.set(pixels, pixels);
  sun.shadow.map?.dispose();
  sun.shadow.map = null;
  ...
}
```
Mengganti ukuran peta bayangan: tekstur lama dibuang, sehingga Three.js membuatnya ulang dengan ukuran baru.

### 4.2 `sky.js`: matahari, bulan, awan

```js
function createNoiseTexture(size = 512) { ... for (let cell = 6, weight = 0.5; cell <= 192; cell *= 2, weight *= 0.55) { ... } }
```
Membuat tekstur derau di CPU. Ini *fractal noise* (fBm): beberapa lapisan derau dengan kisi 6, 12, 24, ... 192 sel, bobot tiap lapisan lebih kecil. Tiap lapisan diinterpolasi bilinear dengan kurva halus `smooth(t) = t²(3−2t)`. Indeks `% cell` membuat kisi *tileable* (berulang tanpa sambungan). Pembangkit acak (`seed * 16807 % 2147483647`) deterministik sehingga awan selalu sama. Hasilnya dinormalisasi ke 0–255.

```js
const material = new THREE.ShaderMaterial({ side: THREE.BackSide, transparent: true, depthWrite: false, ... });
const dome = new THREE.Mesh(new THREE.SphereGeometry(CLOUD_DISTANCE, 48, 24), material);
```
Awan digambar pada bola besar yang dilihat dari dalam (`BackSide`). `depthWrite: false` agar awan tidak menutupi benda di belakangnya secara keliru.

Vertex shader:
```glsl
vDirection = position;
gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
```
Posisi vertex pada bola dikirim ke fragment shader sebagai arah pandang.

Fragment shader:
```glsl
vec3 d = normalize(vDirection);
if (d.y <= 0.0) discard;
vec2 uv = d.xz / (d.y + 0.16) * 0.2;
```
- Di bawah ufuk (`d.y <= 0`) tidak ada awan.
- `d.xz / d.y` adalah proyeksi ke bidang datar di ketinggian tertentu, seperti lapisan awan yang terlihat mengecil ke arah ufuk. `+ 0.16` mencegah pembagian dengan nol di ufuk.

```glsl
float cloudShape(vec2 uv) {
  float large = texture2D(noiseMap, uv + vec2(offset, 0.0)).r;
  float medium = texture2D(noiseMap, uv * 3.0 + ...).r;
  float fine = texture2D(noiseMap, uv * 7.0 + ...).r;
  return large * 0.62 + medium * 0.27 + fine * 0.11;
}
float thickness = smoothstep(0.50, 0.74, n);
```
Tiga skala tekstur derau dicampur untuk bentuk besar, sedang, dan detail halus. `smoothstep` memotong nilai rendah menjadi 0 (langit biru) dan nilai tinggi menjadi 1 (awan tebal). `offset = hour/24` menggeser awan seiring jam. Skala 1, 3, 7 bilangan bulat, jadi pergeseran satu putaran penuh kembali mulus.

```glsl
float towardLight = cloudShape(uv + lightDirection.xz * 0.025);
float brightness = clamp(0.68 + (n - towardLight) * 5.0 - smoothstep(0.62, 0.9, n) * 0.35, 0.0, 1.0);
```
Pencahayaan awan murah: bandingkan ketebalan di titik ini dengan titik sedikit ke arah cahaya. Bila lebih tebal di sini, bagian ini lebih terang (menghadap cahaya). Bagian yang sangat tebal digelapkan. Itu memberi kesan volume.

```glsl
float glare = pow(max(dot(d, lightDirection), 0.0), 24.0);
```
Kilau terang di sekitar matahari. Pangkat 24 membuatnya hanya terlihat sangat dekat arah matahari.

Matahari dan bulan:
```js
const sun = createGlowSprite(240, [[0, '#ffffff'], [0.105, '#fffdf2'], ...]);
```
Matahari adalah `Sprite` (selalu menghadap kamera) dengan tekstur kanvas gradien radial: inti putih menyilaukan, lalu pendar memudar.

```js
const moon = new THREE.Mesh(moonGeometry, new THREE.MeshBasicMaterial({ map: moonTexture, ... }));
moon.position.set(direction.x, -direction.y, -direction.z).multiplyScalar(BODY_DISTANCE);
moon.lookAt(...);
```
Bulan adalah bola bertekstur foto. Posisinya kebalikan matahari (semua komponen dinegasikan). `MeshBasicMaterial` tidak terpengaruh cahaya sehingga selalu tampak terang. `lookAt` memutarnya agar sisi dekat menghadap kamera.

```js
object.material.opacity = THREE.MathUtils.smoothstep(height, -0.05, 0.05);
object.visible = object.material.opacity > 0;
```
Matahari muncul perlahan saat naik di atas ufuk, dan dimatikan sepenuhnya saat di bawah ufuk supaya tidak dirender sia-sia.

```js
follow(camera) { bodies.position.copy(camera.position); clouds.position.copy(camera.position); }
```
Matahari, bulan, dan awan selalu berpusat di kamera, sehingga seberapa pun kamera bergerak mereka tetap tampak sangat jauh (efek *skybox*).

### 4.3 `lamps.js`: cahaya lampu berbasis petak

Masalah: ada 100+ lampu plafon. `PointLight` per lampu membuat tiap piksel menghitung semuanya, terlalu berat.

Solusi: bagi area menjadi petak, dan tiap petak hanya mengingat lampu yang dekat.

```js
const CELL_SIZE = 4, SLOTS_PER_CELL = 24, REACH = 10;
const ORIGIN = new THREE.Vector2(-48, -32);
const COLUMNS = 24, ROWS = 22;
```
Area 96 × 88 m dibagi petak 4 m. Tiap petak menyimpan maksimal 24 lampu dalam jarak 10 m.

```js
function buildCellMap(positions) {
  const data = new Float32Array(SLOTS_PER_CELL * COLUMNS * ROWS * 4);
  for each cell:
    positions.map(p => ({ i, dist: jarak titik p ke kotak petak }))
             .filter(l => l.dist < REACH).sort(...).slice(0, SLOTS_PER_CELL)
             .forEach((l, n) => data.set([x, y, z, 1], offset));
  return new THREE.DataTexture(data, SLOTS_PER_CELL, COLUMNS * ROWS, THREE.RGBAFormat, THREE.FloatType);
}
```
Untuk tiap petak dihitung jarak dari lampu ke kotak petak (dengan *clamp* koordinat lampu ke tepi petak). Lampu yang dekat disimpan, diurutkan dari yang terdekat. Hasilnya `DataTexture` float: tiap baris = satu petak, tiap piksel = satu lampu (xyz = posisi, w = 1 bila terisi). Jadi GPU bisa "melihat tabel" lewat `texelFetch`.

```js
material.onBeforeCompile = (shader) => {
  shader.fragmentShader = shader.fragmentShader.replace('#include <lights_fragment_end>', `... kode GLSL ...`);
};
```
Three.js membuat shader dari potongan `#include`. `onBeforeCompile` memungkinkan menyisipkan kode sendiri. Di sini perhitungan lampu disisipkan setelah perhitungan cahaya standar sehingga material model (tekstur, bayangan, PBR) tetap utuh dan hanya ditambah cahaya lampu.

```glsl
ivec2 cell = ivec2(floor((vWorldPos.xz - origin) / CELL_SIZE));
for (int i = 0; i < SLOTS; i++) {
  vec4 lamp = texelFetch(uCellMap, ivec2(i, cell.y * COLUMNS + cell.x), 0);
  if (lamp.a < 0.5) break;
  vec3 toLamp = lamp.xyz - vWorldPos;
  float dist = length(toLamp);
  if (dist >= REACH) continue;
  vec3 direction = toLamp / dist;
  float cone = smoothstep(0.6, 0.95, direction.y);
  float falloff = (1.0 - pow(dist / REACH, 4.0)) / (1.0 + dist * dist * 0.12);
  received += cone * falloff * max(dot(worldNormal, direction), 0.0) * 5.0;
}
```
Langkah per piksel:
1. Dari posisi dunia piksel, hitung petak mana yang ditempati.
2. Baca lampu-lampu di petak itu; berhenti (`break`) di slot kosong.
3. `cone`: lampu plafon menyorot ke bawah. `direction.y` (arah dari piksel ke lampu) bernilai tinggi jika lampu ada tepat di atas, jadi hanya piksel di bawah lampu yang terang.
4. `falloff`: peredaman jarak. Pembilang `(1 − (d/R)⁴)` memaksa cahaya mencapai tepat nol di jarak R. Penyebut `1 + 0,12 d²` meniru hukum kuadrat terbalik.
5. `max(dot(N, L), 0)` adalah pencahayaan Lambert: permukaan yang menghadap lampu lebih terang.

```glsl
reflectedLight.directDiffuse += vec3(1.0, 0.8, 0.55) * received * uOn * material.diffuseColor;
```
Hasilnya ditambahkan sebagai cahaya diffuse berwarna hangat dikali warna dasar material. `uOn` (0 atau 1) adalah saklar lampu.

```js
addGlowPoints(ceiling.map(p => p.clone().setY(p.y - 0.08)), 0.9, 0.9, map);
```
Pendar di sekitar bohlam digambar sebagai `Points` dengan *additive blending* (warna ditambahkan ke latar sehingga tampak bersinar).

### 4.4 `floor-guard.js`: kamera tidak boleh menembus lantai

```js
const FLOOR_MATERIAL = /^Lantai_(Batu|Atas_Keramik)/i;
registerModel(model) {
  model.traverse(object => { if (object.isMesh && FLOOR_MATERIAL.test(object.material?.name ?? '')) pieces.push(toWorldPositions(...)); });
  colliders = new THREE.Mesh(mergeGeometries(pieces), material);
}
```
Mesh yang materialnya bernama lantai dikumpulkan, dipindahkan ke koordinat dunia, dan digabung menjadi satu mesh tabrakan (ditambah bidang tanah 900×900 m). Pengenalan lewat nama **material** karena nama mesh bisa berubah saat dimuat.

```js
function constrain(camera) {
  const distance = movement.subVectors(camera.position, previous).length();
  if (distance > 1e-5) {
    movement.divideScalar(distance);
    raycaster.set(previous, movement);
    raycaster.far = distance + SAFE_DISTANCE;
    const hit = raycaster.intersectObject(colliders)[0];
    if (hit) camera.position.copy(hit.point).addScaledVector(movement, -SAFE_DISTANCE);
  }
  ...
}
```
Teknik *raycast*: tembakkan sinar dari posisi kamera frame lalu ke posisi sekarang. Bila sinar mengenai lantai di antaranya, kamera ditarik mundur ke titik tumbukan dikurangi jarak aman 0,35 m.

```js
probe.copy(camera.position).y += SAFE_DISTANCE;
raycaster.set(probe, DOWN);
const floor = raycaster.intersectObject(colliders)[0];
if (floor && previous.y >= floor.point.y - 1e-3) camera.position.y = Math.max(camera.position.y, floor.point.y + SAFE_DISTANCE);
```
Pemeriksaan kedua: sinar ke bawah dari sedikit di atas kamera. Bila ada lantai tepat di bawah dan kamera sebelumnya berada di atasnya, kamera ditahan agar tidak lebih rendah dari lantai + 0,35 m. Syarat `previous.y >= ...` mencegah kamera yang memang di bawah lantai (misalnya di bawah lantai 2) ikut tersedot naik.

```js
sync(position) { previous.copy(position); }
```
Dipanggil saat kamera melompat (tanpa animasi): posisi baru dicatat tanpa diperiksa. Tanpa ini, posisi lama dianggap titik awal gerakan dan kamera tertarik ke lantai.

### 4.5 `mesh-merge.js`: mengurangi draw call

```js
const key = `${material.uuid}|${Object.keys(object.geometry.attributes).sort().join()}`;
groups.get(key).push(object);
```
Mesh dikelompokkan menurut material dan daftar atribut. Hanya mesh dengan kunci sama yang bisa digabung menjadi satu geometri.

```js
if (material.transmission > 0) { material.transmission = 0; material.transparent = true; material.opacity = 0.3; material.depthWrite = false; }
```
`transmission` (kaca fisik) membuat Three.js merender seluruh adegan dua kali. Diganti transparansi biasa 30%, jauh lebih murah dan hasilnya masih mirip.

```js
const matrix = new THREE.Matrix4().multiplyMatrices(toRoot, mesh.matrixWorld);
const geometry = mesh.geometry.clone().applyMatrix4(matrix);
if (matrix.determinant() < 0) flipTriangles(geometry);
```
Setiap geometri ditransformasikan ke koordinat bersama (menerapkan posisi, rotasi, skala objeknya). Determinan negatif berarti objek dicerminkan (skala negatif), yang membalik arah depan segitiga, sehingga urutan indeks harus dibalik agar sisi depan tetap benar.

```js
model.add(new THREE.Mesh(merged, meshes[0].material));
meshes.forEach(mesh => mesh.removeFromParent());
```
Mesh gabungan ditambahkan dan mesh asli dihapus. Ratusan draw call menjadi puluhan.

---

## 5. `services/`

### 5.1 `clock.js`

```js
export const CLOCK_SPEEDS = [1 / 60, 5, 15, 30, 60, 120, 240];
```
Satuan: menit waktu masjid per detik nyata. `1/60` menit/detik = 1 detik per detik, yaitu waktu nyata (1:1).

```js
const threshold = minutesPerSecond < 5 ? 1000 : 60;
if (elapsed < threshold) return;
const after = (before + (Math.min(elapsed, threshold + 250) / 1000) * (minutesPerSecond / 60)) % 24;
```
- Pembaruan dibatasi frekuensinya (±16 kali/detik, atau 1 kali/detik di kecepatan rendah) karena tiap pembaruan menghitung ulang bayangan.
- `elapsed` dibatasi agar waktu tidak melompat jauh setelah tab lama tidak aktif.
- Jam bertambah sebesar `detik × (menit/detik ÷ 60)` jam. `% 24` memutar kembali tengah malam.

```js
for (const prayer of getAdhanTimes()) {
  const passed = before <= after
    ? prayer.hour > before && prayer.hour <= after
    : prayer.hour > before || prayer.hour <= after;
  if (passed) onPrayerPassed(prayer);
}
```
Adzan dianggap tiba bila waktunya terlewati antara frame sebelum dan sesudah. Cabang kedua menangani lompatan melewati tengah malam (`after` lebih kecil dari `before`).

### 5.2 `local-time.js`

```js
new Intl.DateTimeFormat('en-GB', { timeZone, year: 'numeric', ..., hourCycle: 'h23' }).formatToParts(now)
```
`Intl.DateTimeFormat` dengan `timeZone` memberi tanggal dan jam di zona tertentu (Asia/Jakarta), tidak peduli zona waktu komputer pengguna. `formatToParts` memecah hasilnya menjadi bagian-bagian yang diubah ke angka. `hourCycle: 'h23'` menjamin jam 0–23 (bukan 24).

### 5.3 `prayer-calculator.js`: hitungan astronomi (cadangan offline)

```js
function sunPosition(jd) {
  const d = jd - 2451545.0;
  const g = wrap(357.529 + 0.98560028 * d, 360);          // anomali rata-rata
  const q = wrap(280.459 + 0.98564736 * d, 360);          // bujur rata-rata
  const l = wrap(q + 1.915 * sin(g) + 0.02 * sin(2 * g), 360); // bujur ekliptika
  const e = 23.439 - 0.00000036 * d;                       // kemiringan sumbu bumi
  ...
  return { declination: asin(sin(e) * sin(l)), equationOfTime: q / 15 - rightAscension };
}
```
Dari tanggal (hari Julian), dihitung posisi matahari: **deklinasi** (sudut matahari terhadap ekuator langit) dan **persamaan waktu** (selisih matahari sungguhan dan jam rata-rata).

```js
const transit = 12 + utcOffset - longitude / 15 - equationOfTime;
```
Zuhur (matahari di meridian) = pukul 12 koreksi zona waktu, koreksi bujur lokasi, dan persamaan waktu.

```js
const hoursFromTransit = (angle) =>
  arccos((-sin(angle) - sin(declination) * sin(latitude)) / (cos(declination) * cos(latitude))) / 15;
```
Selisih waktu dari zuhur ke saat matahari berada pada sudut tertentu di bawah ufuk. Dibagi 15 karena bumi berputar 15° per jam.

```js
subuh: transit - hoursFromTransit(20),   // matahari 20° di bawah ufuk
terbit: transit - hoursFromTransit(0.833),
asar: transit + hoursFromTransit(asrAngle),
magrib: transit + hoursFromTransit(0.833),
isya: transit + hoursFromTransit(18),
```
Metode Kemenag: Subuh pada −20°, Isya pada −18°, terbit dan terbenam pada −0,833° (koreksi pembiasan atmosfer dan jari-jari matahari). Asar saat panjang bayangan = panjang benda + bayangan saat zuhur.

### 5.4 `prayer-api.js` dan `prayer-schedule.js`

```js
const response = await fetch(url, { signal: AbortSignal.timeout(TIMEOUT_MS) });
```
Memanggil API dengan batas waktu 6 detik agar tidak menggantung.

```js
const ordered = PRAYERS.every((prayer, i) => i === 0 || hours[prayer.id] > hours[PRAYERS[i - 1].id]);
if (!ordered) throw new Error('Urutan waktu sholat tidak valid');
```
Pengaman: urutan waktu harus naik (Subuh < Terbit < Zuhur ...). Bila tidak, data dianggap salah dan ditolak.

`prayer-schedule.js` menerapkan tiga lapis:
```js
const cached = readCache(key);
if (cached) apply(cached, 'cache', today);
else { apply(calculatePrayerTimes(today, location), 'calculated', today); fetchOnline(today, key); }
```
1. Ada cache hari ini → langsung dipakai.
2. Tidak ada → tampilkan dulu hasil hitungan sendiri (instan), lalu ambil data online di latar belakang.
3. Data online tiba → `apply(..., 'online')` dan `onChange()` dipanggil agar UI diperbarui.

```js
if (key === dateKey) {
  if (source === 'calculated' && Date.now() >= nextAttemptAt) fetchOnline(today, key);
  return false;
}
```
Bila hari sama dan masih memakai hitungan sendiri, coba ambil online lagi tiap 5 menit. Bila tanggal berganti, jadwal baru dimuat dan cache kemarin dihapus.

### 5.5 `adhan-player.js`

```js
audio.preservesPitch = true;
play(prayerName, { force = false } = {}) {
  if (!enabled || (!force && !audio.paused)) return;
  audio.currentTime = 0;
  audio.play().then(() => onStatusChange(prayerName)).catch(() => {});
}
```
`preservesPitch` menjaga nada saat adzan dipercepat. Adzan yang sedang berbunyi tidak dipotong kecuali `force` (klik preset). `.catch` menelan penolakan karena browser memblokir audio sebelum ada interaksi pengguna.

### 5.6 `storage.js`
Membungkus `localStorage` dengan `try/catch` (penyimpanan bisa diblokir) dan awalan `mmi.` agar tidak bentrok dengan situs lain.

---

## 6. `ui/`

- **`dom.js`**: `$ = id => document.getElementById(id)` dan `$$` untuk `querySelectorAll` yang mengembalikan array.
- **`switch.js`**: membuat saklar dari `<button role="switch">`. Memiliki `value`, menyimpan pilihan ke storage, dan memanggil `onChange` saat awal dan tiap perubahan. Dipakai ulang oleh adzan, pohon, bayangan, awan, dan matahari/bulan.
- **`toast.js`**: menampilkan pesan singkat 2,6 detik; `clearTimeout` mencegah pesan lama menyembunyikan pesan baru.
- **`panels.js`**: mengelola tiga panel. `show(name, visible)` mengatur atribut `hidden`, `aria-pressed`, dan menyimpan pilihan. Di ponsel hanya satu dari pengaturan atau penjelasan yang terbuka. `ResizeObserver` memperbarui variabel CSS `--bottom-inset` agar panel kiri dan kanan berhenti di atas panel sudut kamera sehingga tidak bertabrakan.
- **`camera-picker.js`**: membuat tombol sudut dari `CAMERA_VIEWS`, dan `director.onSelect` memperbarui judul dan teks penjelasan serta tombol aktif.
- **`time-controls.js`**: tombol preset dibuat dari jadwal (`replaceChildren` membangun ulang saat jadwal berubah). Kolom jam ketik: `onfocus` memilih semua teks, `onblur` menerapkan nilai (`parseHour`), tidak valid diberi kelas `invalid` dan dikembalikan. `syncToRealTime` mengatur jam ke waktu Surabaya, kecepatan 1:1, dan menjalankan jam.
- **`lamp-controls.js`**: mode otomatis menyalakan lampu bila `schedule.isDark(jam)`. Menekan saklar manual mematikan mode otomatis (pengguna mengambil alih).
- **`graphics-controls.js`**: kualitas (`setPixelRatio` dan ukuran peta bayangan), serta saklar pohon, bayangan, awan, dan matahari/bulan. `attachTrees` dipanggil setelah model selesai dimuat, karena grup pohon baru ada saat itu.
- **`auto-rotate-controls.js`**: `controls.autoRotate` dan kecepatan = `BASE_AUTO_ROTATE_SPEED × faktor`.
- **`shortcuts.js`**: pintasan keyboard (1–9 dan 0 untuk sudut, P, C, I, R, H). Diabaikan bila fokus ada di kolom teks, agar mengetik jam tidak memindah kamera.
- **`loader-screen.js`**: bar kemajuan, dan `hide()` menunggu minimal 2 detik sejak halaman dibuka agar tagline sempat terbaca lalu memudar 0,6 detik.

---

## 7. `config/`

Hanya data, tanpa logika, sehingga mudah diubah tanpa risiko merusak program:
- `camera-views.js`: 12 sudut (`position`, `target`, `title`, `description`, `fov` opsional, `fixed` opsional).
- `quality-presets.js`: `pixelRatio` dan `shadowMapSize` untuk Rendah/Sedang/Tinggi.
- `prayer-times.js`: daftar waktu (`id`, `label`, `adhan`), serta `parseHour` dan `formatHour`.
- `location.js`: koordinat, UTC+7, dan zona `Asia/Jakarta`.

---

## 8. Istilah

| Istilah | Arti singkat |
|---|---|
| Mesh | Geometri (titik dan segitiga) + material |
| Draw call | Satu perintah menggambar ke GPU; makin sedikit makin cepat |
| Vertex / fragment shader | Program GPU per titik / per piksel |
| Uniform / varying | Nilai dari CPU ke shader / nilai antar vertex ke fragment shader |
| Lerp | Interpolasi linear: `a + (b − a) × t` |
| Smoothstep | Interpolasi berkurva halus antara dua batas |
| Raycast | Menembakkan sinar untuk mencari objek yang mengenainya |
| Shadow map | Peta kedalaman dari sudut cahaya untuk menentukan bayangan |
| PBR | Pencahayaan berbasis fisika (kasar/logam) |
| Tone mapping | Memetakan cahaya HDR ke rentang layar |
| Dependency injection | Modul menerima kebutuhannya lewat parameter |
| Callback | Fungsi yang diberikan untuk dipanggil nanti |
