// Meringankan model: menggabungkan mesh yang materialnya sama dan menyederhanakan kaca.
// Model asli punya ratusan mesh; setiap mesh = satu draw call, sehingga penggabungan sangat membantu.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

/** Mesh dengan skala negatif (hasil mirror) perlu dibalik urutan segitiganya. */
function flipTriangles(geometry) {
  const index = geometry.index.array;
  for (let i = 0; i < index.length; i += 3) [index[i + 1], index[i + 2]] = [index[i + 2], index[i + 1]];
}

/** Mengubah `model` di tempat. */
export function mergeMeshes(model) {
  model.updateMatrixWorld(true);
  const groups = new Map();

  model.traverse((object) => {
    if (!object.isMesh) return;
    const material = object.material;
    // Efek "transmission" membuat seluruh adegan digambar dua kali; ganti dengan transparan biasa.
    if (material.transmission > 0) {
      material.transmission = 0;
      material.transparent = true;
      material.opacity = 0.3;
      material.depthWrite = false;
    }
    if (material.transparent || object.isSkinnedMesh || !object.geometry.index) return;
    const key = `${material.uuid}|${Object.keys(object.geometry.attributes).sort().join()}`;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(object);
  });

  const toRoot = new THREE.Matrix4().copy(model.matrixWorld).invert();
  for (const meshes of groups.values()) {
    if (meshes.length < 2) continue;
    const geometries = meshes.map((mesh) => {
      const matrix = new THREE.Matrix4().multiplyMatrices(toRoot, mesh.matrixWorld);
      const geometry = mesh.geometry.clone().applyMatrix4(matrix);
      if (matrix.determinant() < 0) flipTriangles(geometry);
      return geometry;
    });
    const merged = mergeGeometries(geometries);
    if (!merged) continue; // atribut tidak cocok: biarkan apa adanya
    model.add(new THREE.Mesh(merged, meshes[0].material));
    meshes.forEach((mesh) => mesh.removeFromParent());
  }
}
