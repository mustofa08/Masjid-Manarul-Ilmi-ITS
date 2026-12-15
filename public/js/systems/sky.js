// Matahari, bulan, dan awan. Semuanya berpusat di kamera sehingga terasa sangat jauh.
import * as THREE from 'three';

const BODY_DISTANCE = 800;      // matahari dan bulan
const CLOUD_DISTANCE = 880; // kubah awan (harus di bawah batas pandang kamera, 1000)

const BRIGHT = { day: new THREE.Color(0xffffff), dusk: new THREE.Color(0xffc08a), night: new THREE.Color(0x35415f) };
const SHADE = { day: new THREE.Color(0xa9b8c9), dusk: new THREE.Color(0x8a6272), night: new THREE.Color(0x131b30) };

// Derau berulang (tanpa sambungan) untuk bentuk awan, dihitung sekali saat halaman dibuka.
function createNoiseTexture(size = 512) {
  let seed = 11;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const smooth = (t) => t * t * (3 - 2 * t);
  const values = new Float32Array(size * size);

  for (let cell = 6, weight = 0.5; cell <= 192; cell *= 2, weight *= 0.55) {
    const lattice = Float32Array.from({ length: cell * cell }, random);
    const sample = (x, y) => lattice[(y % cell) * cell + (x % cell)];
    for (let y = 0; y < size; y++) {
      const v = (y / size) * cell;
      const iy = Math.floor(v);
      const fy = smooth(v - iy);
      for (let x = 0; x < size; x++) {
        const u = (x / size) * cell;
        const ix = Math.floor(u);
        const fx = smooth(u - ix);
        const top = sample(ix, iy) + (sample(ix + 1, iy) - sample(ix, iy)) * fx;
        const bottom = sample(ix, iy + 1) + (sample(ix + 1, iy + 1) - sample(ix, iy + 1)) * fx;
        values[y * size + x] += (top + (bottom - top) * fy) * weight;
      }
    }
  }

  let min = Infinity;
  let max = -Infinity;
  for (const n of values) { min = Math.min(min, n); max = Math.max(max, n); }
  const data = new Uint8Array(size * size * 4);
  values.forEach((n, i) => data.fill(Math.round(((n - min) / (max - min)) * 255), i * 4, i * 4 + 4));

  const t = new THREE.DataTexture(data, size, size);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.needsUpdate = true;
  return t;
}

function createClouds() {
  const material = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    transparent: true,
    depthWrite: false,
    uniforms: {
      noiseMap: { value: createNoiseTexture() },
      offset: { value: 0 },
      lightDirection: { value: new THREE.Vector3(0, 1, 0) },
      bright: { value: new THREE.Color() },
      shade: { value: new THREE.Color() },
      density: { value: 1 },
    },
    vertexShader: `
      varying vec3 vDirection;
      void main() {
        vDirection = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: `
      uniform sampler2D noiseMap;
      uniform float offset, density;
      uniform vec3 lightDirection, bright, shade;
      varying vec3 vDirection;

      // Skala 1, 3, 7 adalah bilangan bulat, jadi geseran 0..1 kembali mulus lewat tengah malam.
      float cloudShape(vec2 uv) {
        float large = texture2D(noiseMap, uv + vec2(offset, 0.0)).r;
        float medium = texture2D(noiseMap, uv * 3.0 + vec2(offset * 3.0, 0.37)).r;
        float fine = texture2D(noiseMap, uv * 7.0 + vec2(0.61, offset * 7.0)).r;
        return large * 0.62 + medium * 0.27 + fine * 0.11;
      }

      void main() {
        vec3 d = normalize(vDirection);
        if (d.y <= 0.0) discard;
        vec2 uv = d.xz / (d.y + 0.16) * 0.2; // seperti lapisan datar di ketinggian
        float n = cloudShape(uv);
        float thickness = smoothstep(0.50, 0.74, n);
        if (thickness <= 0.0) discard;

        // Sisi yang menghadap sinar lebih terang, bagian tebal lebih gelap.
        float towardLight = cloudShape(uv + lightDirection.xz * 0.025);
        float brightness = clamp(0.68 + (n - towardLight) * 5.0 - smoothstep(0.62, 0.9, n) * 0.35, 0.0, 1.0);
        vec3 color = mix(shade, bright, brightness);
        float glare = pow(max(dot(d, lightDirection), 0.0), 24.0);
        color += bright * glare * (1.0 - thickness) * 0.6;

        gl_FragColor = vec4(color, thickness * density * smoothstep(0.0, 0.14, d.y));
        #include <colorspace_fragment>
      }`,
  });
  const dome = new THREE.Mesh(new THREE.SphereGeometry(CLOUD_DISTANCE, 48, 24), material);
  dome.renderOrder = -1; // digambar setelah matahari/bulan, sehingga bisa menutupinya
  dome.frustumCulled = false;
  return dome;
}

function createGlowSprite(size, stops) {
  const canvas = Object.assign(document.createElement('canvas'), { width: 512, height: 512 });
  const ctx = canvas.getContext('2d');
  const g = ctx.createRadialGradient(256, 256, 0, 256, 256, 256);
  stops.forEach(([position, color]) => g.addColorStop(position, color));
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 512, 512);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map, depthWrite: false, fog: false, toneMapped: false }));
  s.scale.set(size, size, 1);
  return s;
}

export function createSky(scene, onChange) {
  // Matahari: cakram kecil menyilaukan dengan pendar yang memudar halus.
  const sun = createGlowSprite(240, [
    [0, '#ffffff'], [0.105, '#fffdf2'], [0.125, 'rgba(255,244,200,.75)'],
    [0.2, 'rgba(255,230,160,.3)'], [0.45, 'rgba(255,214,130,.09)'], [1, 'rgba(255,200,100,0)'],
  ]);
  sun.renderOrder = -2;

  // Bulan: bola dengan foto permukaan bulan, plus pendar tipis.
  const moonGeometry = new THREE.SphereGeometry(19, 48, 32);
  moonGeometry.rotateY(-Math.PI / 2); // sisi dekat bulan (tengah foto) menghadap +Z
  const moonTexture = new THREE.TextureLoader().load('assets/textures/moon.jpg', () => onChange?.());
  moonTexture.colorSpace = THREE.SRGBColorSpace;
  moonTexture.anisotropy = 4;
  const moon = new THREE.Mesh(
    moonGeometry,
    new THREE.MeshBasicMaterial({ map: moonTexture, transparent: true, fog: false, toneMapped: false }),
  );
  moon.renderOrder = -2;
  const halo = createGlowSprite(150, [
    [0, 'rgba(200,215,255,.45)'], [0.25, 'rgba(190,208,255,.22)'], [1, 'rgba(180,200,255,0)'],
  ]);
  halo.renderOrder = -3;

  const bodies = new THREE.Group();
  bodies.add(sun, halo, moon);
  const clouds = createClouds();
  scene.add(bodies, clouds);

  return {
    // arah = arah matahari (vektor satuan). Bulan menempuh lintasan yang sama pada malam hari.
    setTime(hour, direction, brightness, dusk) {
      sun.position.copy(direction).multiplyScalar(BODY_DISTANCE);
      moon.position.set(direction.x, -direction.y, -direction.z).multiplyScalar(BODY_DISTANCE);
      moon.lookAt(bodies.position.x, bodies.position.y, bodies.position.z);
      halo.position.copy(moon.position);

      for (const [object, height] of [[sun, direction.y], [moon, -direction.y], [halo, -direction.y]]) {
        object.material.opacity = THREE.MathUtils.smoothstep(height, -0.05, 0.05);
        object.visible = object.material.opacity > 0;
      }
      sun.material.color.set(0xffffff).lerp(BRIGHT.dusk, dusk);

      const u = clouds.material.uniforms;
      u.offset.value = hour / 24;
      u.lightDirection.value.copy(direction.y > -0.02 ? direction : moon.position).normalize();
      u.bright.value.copy(BRIGHT.night).lerp(BRIGHT.day, brightness).lerp(BRIGHT.dusk, dusk * 0.85);
      u.shade.value.copy(SHADE.night).lerp(SHADE.day, brightness).lerp(SHADE.dusk, dusk * 0.85);
      u.density.value = 0.7 + 0.25 * brightness;
    },
    follow(camera) {
      bodies.position.copy(camera.position);
      clouds.position.copy(camera.position);
    },
    setCloudsVisible(visible) { clouds.visible = visible; },
    setBodiesVisible(visible) { bodies.visible = visible; },
  };
}
