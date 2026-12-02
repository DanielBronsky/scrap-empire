import * as THREE from 'three';
import type { World } from './World';

/**
 * Dev-only object inspector: Alt/Option + click logs what is under the cursor (asset key, source table entry,
 * position, rotation) and outlines it for 3 s. Decor meshes have raycast disabled (`inert`), so this tests the
 * mesh geometry directly. Installed only when import.meta.env.DEV; never touches gameplay state.
 */
export function installDevInspector(world: World, el: HTMLElement, camera: THREE.Camera) {
  const ray = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  const raycastMesh = THREE.Mesh.prototype.raycast;
  let box: THREE.BoxHelper | null = null;
  let timer = 0;

  const visible = (o: THREE.Object3D | null) => {
    for (; o; o = o.parent) if (!o.visible) return false;
    return true;
  };

  const down = (e: PointerEvent) => {
    if (!e.altKey || !e.isPrimary || e.button !== 0) return;
    const r = el.getBoundingClientRect();
    ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    const hits: THREE.Intersection[] = [];
    world.root.traverse((o) => {
      if ((o as THREE.Mesh).isMesh && visible(o)) raycastMesh.call(o as THREE.Mesh, ray, hits);
    });
    hits.sort((a, b) => a.distance - b.distance);
    const hit = hits[0];
    if (!hit) return console.log('[inspect] nothing under cursor');

    // Top-level object under world.root = the placed asset (its name is the asset key).
    let top: THREE.Object3D = hit.object;
    while (top.parent && top.parent !== world.root) top = top.parent;
    const path: string[] = [];
    for (let o: THREE.Object3D | null = hit.object; o && o !== world.root; o = o.parent) path.push(o.name || `(${o.type})`);
    const r2 = (n: number) => Math.round(n * 100) / 100;
    console.log('[inspect]', {
      key: top.name || '(unnamed)',
      source: top.userData.src ?? '(not tagged)',
      position: [r2(top.position.x), r2(top.position.y), r2(top.position.z)],
      rotationY: r2(top.rotation.y),
      scale: [r2(top.scale.x), r2(top.scale.y), r2(top.scale.z)],
      decor: !!top.userData.decor,
      hitPoint: [r2(hit.point.x), r2(hit.point.y), r2(hit.point.z)],
      path: path.join(' ← '),
      object: top,
    });

    (window as unknown as Record<string, unknown>).$obj = top; // console: $obj.position.x += 1
    const scene = world.root.parent ?? world.root;
    if (box) scene.remove(box), box.dispose();
    box = new THREE.BoxHelper(top, 0xff00ff);
    scene.add(box);
    clearTimeout(timer);
    timer = window.setTimeout(() => {
      if (box) scene.remove(box), box.dispose(), (box = null);
    }, 3000);
  };

  el.addEventListener('pointerdown', down);
  return () => {
    el.removeEventListener('pointerdown', down);
    clearTimeout(timer);
    if (box) (world.root.parent ?? world.root).remove(box), box.dispose();
  };
}
