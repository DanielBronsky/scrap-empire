import * as THREE from 'three';

/** Orbit target the framing updates (OrbitControls, or a plain stand-in for a fixed game camera). */
export interface FrameTarget {
  target: THREE.Vector3;
  update(): void;
}

const _v = new THREE.Vector3();
/**
 * Deterministic orthographic framing: looks along `dir`, then pans/zooms so every corner of `box`
 * is inside the viewport with `margin`. Depends only on the box, the direction and the canvas size.
 */
export function frameBox(cam: THREE.OrthographicCamera, controls: FrameTarget, box: THREE.Box3, dir: THREE.Vector3, width: number, height: number, margin = 1.04) {
  const center = box.getCenter(new THREE.Vector3());
  const dist = box.getSize(_v).length() * 2;
  cam.position.copy(center).addScaledVector(dir, dist);
  cam.up.set(0, 1, 0);
  cam.lookAt(center);
  cam.updateMatrixWorld(true);
  const right = new THREE.Vector3().setFromMatrixColumn(cam.matrixWorld, 0);
  const up = new THREE.Vector3().setFromMatrixColumn(cam.matrixWorld, 1);
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
  for (let i = 0; i < 8; i++) {
    _v.set(i & 1 ? box.max.x : box.min.x, i & 2 ? box.max.y : box.min.y, i & 4 ? box.max.z : box.min.z).sub(center);
    const x = _v.dot(right), y = _v.dot(up);
    minX = Math.min(minX, x); maxX = Math.max(maxX, x);
    minY = Math.min(minY, y); maxY = Math.max(maxY, y);
  }
  const target = center.clone().addScaledVector(right, (minX + maxX) / 2).addScaledVector(up, (minY + maxY) / 2);
  cam.position.copy(target).addScaledVector(dir, dist);
  cam.near = 0.1;
  cam.far = dist * 3;
  cam.zoom = Math.min(width / (maxX - minX), height / (maxY - minY)) / margin;
  cam.updateProjectionMatrix();
  controls.target.copy(target);
  controls.update();
}
