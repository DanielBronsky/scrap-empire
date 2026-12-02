import * as THREE from 'three';
import { PRESS } from '../config';
import { PALETTE } from '../../asset-lab/styling/materialLibrary';

/**
 * TEMPORARY press: built from Three.js primitives (no human-made press model exists in the packs).
 * Sized around the car: bed + 4 columns + crossbeam + hydraulic cylinder + moving plate.
 */
export interface Press {
  group: THREE.Group;
  /** Sets the plate's bottom face height (world Y relative to the press origin). */
  setPlate(bottom: number): void;
  plateBottom: number;
  openBottom: number;
  closedBottom: number;
  /** Inner clear space between columns (x = length, z = width) and bed top height. */
  interior: { length: number; width: number; bedTop: number };
  dispose(): void;
}

export function buildPress(carHeight: number): Press {
  const g = new THREE.Group();
  g.name = 'press';
  const yellow = new THREE.MeshStandardMaterial({ color: PALETTE.yellow, roughness: 0.5, metalness: 0.2 });
  const graphite = new THREE.MeshStandardMaterial({ color: PALETTE.graphite, roughness: 0.6, metalness: 0.3 });
  const steel = new THREE.MeshStandardMaterial({ color: PALETTE.steel, roughness: 0.35, metalness: 0.7 });
  const mats = [yellow, graphite, steel];
  const geos: THREE.BufferGeometry[] = [];
  const box = (w: number, h: number, d: number, m: THREE.Material, x: number, y: number, z: number) => {
    const geo = new THREE.BoxGeometry(w, h, d);
    geos.push(geo);
    const mesh = new THREE.Mesh(geo, m);
    mesh.position.set(x, y, z);
    mesh.castShadow = mesh.receiveShadow = true;
    g.add(mesh);
    return mesh;
  };
  const L = PRESS.bedLength, W = PRESS.bedWidth, H = PRESS.height, bed = PRESS.bedHeight;
  const col = 0.4;
  box(L + col * 2 + 0.2, bed, W + 0.2, graphite, 0, bed / 2, 0);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) box(col, H, col, yellow, sx * (L / 2 + col / 2), H / 2, sz * (W / 2 - col / 2));
  // crossbeams along X at both sides + a top cap
  for (const sz of [-1, 1]) box(L + col * 2, 0.45, col, yellow, 0, H - 0.22, sz * (W / 2 - col / 2));
  box(1.2, 0.45, W, yellow, 0, H - 0.22, 0);
  const cylinder = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.9, 20), graphite);
  geos.push(cylinder.geometry);
  cylinder.position.set(0, H + 0.45, 0);
  cylinder.castShadow = true;
  g.add(cylinder);

  const openBottom = bed + carHeight + PRESS.plateIdleGap;
  const closedBottom = bed + PRESS.crushedHeight;
  const plateH = 0.35;
  const plate = box(L - 0.15, plateH, W - col * 2 - 0.1, graphite, 0, 0, 0);
  // rod from the cylinder to the plate (scaled each frame)
  const rodGeo = new THREE.CylinderGeometry(0.16, 0.16, 1, 16).translate(0, -0.5, 0);
  geos.push(rodGeo);
  const rod = new THREE.Mesh(rodGeo, steel);
  rod.position.set(0, H, 0);
  rod.castShadow = true;
  g.add(rod);

  const press: Press = {
    group: g,
    plateBottom: openBottom,
    openBottom,
    closedBottom,
    interior: { length: L, width: W - col * 2, bedTop: bed },
    setPlate(bottom: number) {
      press.plateBottom = bottom;
      plate.position.y = bottom + plateH / 2;
      rod.scale.y = Math.max(0.01, H - (bottom + plateH));
    },
    dispose() {
      geos.forEach((x) => x.dispose());
      mats.forEach((m) => m.dispose());
    },
  };
  press.setPlate(openBottom);
  return press;
}
