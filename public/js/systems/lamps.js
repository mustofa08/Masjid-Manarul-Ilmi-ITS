// Lampu masjid: cahaya dan pendar muncul tepat di posisi benda lampu pada model.
// Ada 100+ lampu plafon, terlalu berat jika masing-masing dibuat THREE.PointLight.
// Maka area dibagi menjadi petak; tiap piksel hanya menghitung lampu di petaknya.
import * as THREE from 'three';

const CELL_SIZE = 4;                 // ukuran petak (meter)
const SLOTS_PER_CELL = 24;                 // jumlah lampu maksimum per petak
const REACH = 10;            // jarak sorot lampu plafon (meter)
const ORIGIN = new THREE.Vector2(-48, -32);
const COLUMNS = 24, ROWS = 22;

// Material pada model yang berpijar saat lampu menyala: [warna, intensitas]
const GLOW_MATERIALS = {
  Lampu_Bohlam: [0xffd18c, 6],
  Lampu_Lilin: [0xffe2b0, 0.8],
  Lampu_Plafon_Bohlam: [0xffe6bd, 5],
};

function centerOf(mesh) {
  return new THREE.Box3().setFromObject(mesh).getCenter(new THREE.Vector3());
}

function createGlowTexture() {
  const canvas = Object.assign(document.createElement('canvas'), { width: 64, height: 64 });
  const g = canvas.getContext('2d');
  const gradient = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  gradient.addColorStop(0, 'rgba(255,255,255,1)');
  gradient.addColorStop(0.2, 'rgba(255,230,180,.7)');
  gradient.addColorStop(1, 'rgba(255,200,120,0)');
  g.fillStyle = gradient;
  g.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(canvas);
}

// Untuk tiap petak, simpan posisi lampu yang jangkauannya menyentuh petak itu (a = 1 jika terisi).
function buildCellMap(positions) {
  const data = new Float32Array(SLOTS_PER_CELL * COLUMNS * ROWS * 4);
  for (let b = 0; b < ROWS; b++) {
    for (let k = 0; k < COLUMNS; k++) {
      const x0 = ORIGIN.x + k * CELL_SIZE, z0 = ORIGIN.y + b * CELL_SIZE;
      positions
        .map((p, i) => ({
          i,
          dist: Math.hypot(p.x - THREE.MathUtils.clamp(p.x, x0, x0 + CELL_SIZE), p.z - THREE.MathUtils.clamp(p.z, z0, z0 + CELL_SIZE)),
        }))
        .filter((l) => l.dist < REACH)
        .sort((a, c) => a.dist - c.dist)
        .slice(0, SLOTS_PER_CELL)
        .forEach((l, n) => { data.set([...positions[l.i].toArray(), 1], ((b * COLUMNS + k) * SLOTS_PER_CELL + n) * 4); });
    }
  }
  const t = new THREE.DataTexture(data, SLOTS_PER_CELL, COLUMNS * ROWS, THREE.RGBAFormat, THREE.FloatType);
  t.needsUpdate = true;
  return t;
}

// Sisipkan perhitungan cahaya lampu ke shader material bawaan Three.js.
function injectLampShader(material, uniform) {
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniform);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWorldPos;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec3 vWorldPos;
        uniform vec3 uPendant;
        uniform float uOn;
        uniform highp sampler2D uCellMap;`)
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
        if (uOn > 0.0) {
          vec3 worldNormal = inverseTransformDirection(normal, viewMatrix);
          float received = 0.0;
          ivec2 cell = ivec2(floor((vWorldPos.xz - vec2(${ORIGIN.x.toFixed(1)}, ${ORIGIN.y.toFixed(1)})) / ${CELL_SIZE.toFixed(1)}));
          if (cell.x >= 0 && cell.y >= 0 && cell.x < ${COLUMNS} && cell.y < ${ROWS}) {
            for (int i = 0; i < ${SLOTS_PER_CELL}; i++) {
              vec4 lamp = texelFetch(uCellMap, ivec2(i, cell.y * ${COLUMNS} + cell.x), 0);
              if (lamp.a < 0.5) break;
              vec3 toLamp = lamp.xyz - vWorldPos;
              float dist = length(toLamp);
              if (dist >= ${REACH.toFixed(1)}) continue;
              vec3 direction = toLamp / dist;
              float cone = smoothstep(0.6, 0.95, direction.y); // lampu plafon menyorot ke bawah
              float falloff = (1.0 - pow(dist / ${REACH.toFixed(1)}, 4.0)) / (1.0 + dist * dist * 0.12);
              received += cone * falloff * max(dot(worldNormal, direction), 0.0) * 5.0;
            }
          }
          // lampu gantung menyebar ke segala arah
          vec3 toLamp = uPendant - vWorldPos;
          float dist = length(toLamp);
          received += max(dot(worldNormal, toLamp / dist), 0.0) * max(1.0 - dist / 26.0, 0.0) * 1.6;
          reflectedLight.directDiffuse += vec3(1.0, 0.8, 0.55) * received * uOn * material.diffuseColor;
        }`);
  };
  material.customProgramCacheKey = () => 'lamp';
  material.needsUpdate = true;
}

export function createLamps(scene) {
  const glow = new THREE.Group();
  scene.add(glow);
  const glowMaterials = new Set();
  const uOn = { value: 1 };
  let on = true;

  function apply() {
    uOn.value = on ? 1 : 0;
    glow.visible = on;
    glowMaterials.forEach((m) => {
      const [color, intensity] = GLOW_MATERIALS[m.name];
      m.emissive.set(color);
      m.emissiveIntensity = on ? intensity : 0;
    });
  }

  function addGlowPoints(positions, size, opacity, map) {
    const geo = new THREE.BufferGeometry().setFromPoints(positions);
    const mat = new THREE.PointsMaterial({
      map, size: size, opacity: opacity, transparent: true,
      blending: THREE.AdditiveBlending, depthWrite: false,
    });
    glow.add(new THREE.Points(geo, mat));
  }

  return {
    setOn(value) { on = value; apply(); },

    // Panggil SEBELUM mesh digabung, agar posisi tiap lampu masih terpisah.
    registerModel(model) {
      model.updateMatrixWorld(true);
      const ceiling = [];
      const pendant = new THREE.Vector3(0, 10.6, 0);
      const materials = new Set();
      model.traverse((o) => {
        if (!o.isMesh) return;
        const name = o.material.name;
        if (name === 'Lampu_Plafon_Bohlam') ceiling.push(centerOf(o));
        if (name === 'Lampu_Bohlam') pendant.copy(centerOf(o));
        if (GLOW_MATERIALS[name]) glowMaterials.add(o.material);
        if (o.material.isMeshStandardMaterial) materials.add(o.material);
      });

      const uniform = {
        uPendant: { value: pendant },
        uCellMap: { value: buildCellMap(ceiling) },
        uOn,
      };
      materials.forEach((m) => injectLampShader(m, uniform));

      const map = createGlowTexture();
      addGlowPoints(ceiling.map((p) => p.clone().setY(p.y - 0.08)), 0.9, 0.9, map);
      addGlowPoints([pendant], 5, 0.45, map);
      apply();
    },
  };
}
