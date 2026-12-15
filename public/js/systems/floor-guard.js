// Penahan lantai: kamera tidak boleh menembus lantai (dinding dan benda lain tetap boleh ditembus).
// Yang dihitung sebagai lantai: tanah, serta mesh bermaterial Lantai_Batu (lantai utama dan tangga)
// dan Lantai_Atas_Keramik (lantai 2). Pengenalan lewat nama material karena nama mesh bisa berubah saat dimuat.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const SAFE_DISTANCE = 0.35; // meter antara kamera dan permukaan lantai
const FLOOR_MATERIAL = /^Lantai_(Batu|Atas_Keramik)/i;
const DOWN = new THREE.Vector3(0, -1, 0);

/** Salinan geometri yang hanya berisi posisi, sudah dalam koordinat dunia. */
function toWorldPositions(geometry, matrix) {
  const copy = geometry.index ? geometry.toNonIndexed() : geometry.clone();
  for (const name of Object.keys(copy.attributes)) if (name !== 'position') copy.deleteAttribute(name);
  return copy.applyMatrix4(matrix);
}

export function createFloorGuard() {
  const raycaster = new THREE.Raycaster();
  const material = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide });
  const pieces = [toWorldPositions(new THREE.PlaneGeometry(900, 900).rotateX(-Math.PI / 2), new THREE.Matrix4())];

  let colliders = new THREE.Mesh(pieces[0], material);
  const previous = new THREE.Vector3(); // posisi kamera pada gambar sebelumnya
  const movement = new THREE.Vector3();
  const probe = new THREE.Vector3();

  /** Menahan gerakan yang akan menembus lantai, dan menjaga jarak aman dari lantai di bawah kamera. */
  function constrain(camera) {
    const distance = movement.subVectors(camera.position, previous).length();

    // 1) Gerakan dari previous ke sekarang tidak boleh melewati permukaan lantai.
    if (distance > 1e-5) {
      movement.divideScalar(distance);
      raycaster.set(previous, movement);
      raycaster.far = distance + SAFE_DISTANCE;
      const hit = raycaster.intersectObject(colliders)[0];
      if (hit) camera.position.copy(hit.point).addScaledVector(movement, -SAFE_DISTANCE);
    }

    // 2) Jangan terlalu dekat dengan lantai di bawahnya (hanya bila sebelumnya berada di atas lantai itu).
    probe.copy(camera.position).y += SAFE_DISTANCE;
    raycaster.set(probe, DOWN);
    raycaster.far = SAFE_DISTANCE * 2;
    const floor = raycaster.intersectObject(colliders)[0];
    if (floor && previous.y >= floor.point.y - 1e-3) {
      camera.position.y = Math.max(camera.position.y, floor.point.y + SAFE_DISTANCE);
    }
  }

  return {
    /** Panggil SEBELUM mesh digabung, selagi material tiap mesh masih terpisah. */
    registerModel(model) {
      model.updateMatrixWorld(true);
      model.traverse((object) => {
        if (object.isMesh && FLOOR_MATERIAL.test(object.material?.name ?? '')) {
          pieces.push(toWorldPositions(object.geometry, object.matrixWorld));
        }
      });
      colliders = new THREE.Mesh(mergeGeometries(pieces), material);
    },

    /** Dipanggil tiap frame setelah kontrol kamera berjalan. `check` = apakah gerakan ini perlu diperiksa. */
    follow(camera, check) {
      if (check) constrain(camera);
      previous.copy(camera.position);
    },

    /** Lompatan langsung (bukan gerakan) tidak perlu diperiksa: catat posisi barunya saja. */
    sync(position) {
      previous.copy(position);
    },
  };
}
