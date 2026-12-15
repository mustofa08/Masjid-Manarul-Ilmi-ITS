// Memuat dan menyiapkan model masjid (GLB dari Blender).
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { mergeMeshes } from '../systems/mesh-merge.js';

// Objek pohon di model diberi nama "Tree", "Tree.B.001", "Tree_C.012", dst.
const TREE_NAME = /^Tree/i;

/**
 * @param {string} url
 * @param {(fraction: number) => void} onProgress  0..1
 * @returns {Promise<THREE.Group>}
 */
export function loadMosqueModel(url, onProgress) {
  return new Promise((resolve, reject) => {
    // Decoder meshopt: model produksi dikompres (lihat README), model mentah tetap bisa dimuat.
    new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).load(
      url,
      (gltf) => resolve(toFloat32Attributes(gltf.scene)),
      (event) => { if (event.total) onProgress(Math.min(1, event.loaded / event.total)); },
      reject,
    );
  });
}

/**
 * Model terkompresi (meshopt + kuantisasi) menyimpan vertex sebagai Int16/Int8. Penggabung mesh dan floor guard
 * butuh Float32 seragam, jadi semua atribut dikembalikan ke Float32 (nilai ternormalisasi ikut dikonversi).
 */
function toFloat32Attributes(root) {
  const done = new Set();
  root.traverse((object) => {
    const geometry = object.geometry;
    if (!geometry || done.has(geometry)) return;
    done.add(geometry);
    for (const [name, attribute] of Object.entries(geometry.attributes)) {
      if (attribute.array instanceof Float32Array) continue;
      const { count, itemSize } = attribute;
      const floats = new Float32Array(count * itemSize);
      for (let i = 0; i < count; i++) {
        for (let k = 0; k < itemSize; k++) floats[i * itemSize + k] = attribute.getComponent(i, k);
      }
      geometry.setAttribute(name, new THREE.BufferAttribute(floats, itemSize));
    }
  });
  return root;
}

/**
 * Menyiapkan model agar ringan dan siap ditambahkan ke adegan.
 * Pohon dipisah ke grup sendiri (juga digabung sendiri) supaya bisa disembunyikan lewat Pengaturan.
 * @returns {{ building: THREE.Group, trees: THREE.Group }}
 */
export function prepareMosque(root, { environment, floorGuard }) {
  // Dua langkah ini membaca data per objek (posisi lampu, material lantai), jadi harus sebelum digabung.
  environment.registerModel(root);
  floorGuard.registerModel(root);

  const trees = new THREE.Group();
  for (const child of [...root.children]) if (TREE_NAME.test(child.name)) trees.add(child);

  mergeMeshes(root);
  mergeMeshes(trees);

  for (const group of [root, trees]) {
    group.traverse((object) => {
      if (!object.isMesh) return;
      object.castShadow = !object.material.transparent;
      object.receiveShadow = true;
    });
  }

  return { building: root, trees };
}
