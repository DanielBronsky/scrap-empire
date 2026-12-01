import * as THREE from 'three';

/**
 * Junkyard composition (Tasks 008/012, visual only — nothing here is clickable, persisted or counted as a resource).
 * Everything sits behind the fence (z < −3.6) or outside the pad, so it never covers the intake, press, skip,
 * terminal or the hint/HUD area; with the iso camera at +X+Z, objects at lower x+z are drawn *behind* the active
 * zone. Positions are hand-placed and deterministic (same yard every load).
 */
export type YardCarKey = 'car' | 'carSuv' | 'carVan' | 'carHatch' | 'carLux' | 'carTruck';
export type ScrapKey = 'door' | 'bumper' | 'tire' | 'plate' | 'drivetrain';

/** Workshop (City Kit Industrial `building-h`) at the back-left by the road spur, roller door towards the pad (+X): [x, z, rotY, scale]. */
export const GARAGE: [number, number, number, number] = [-9.4, -6.4, -Math.PI / 2, 0.55];

/**
 * Old-car storage behind the fence: [model, x, z, rotY, wheels kept]. Wheelless hulks sit on the ground.
 * Kept out of the screen area behind the press frame (x − z ∈ [−0.5, 7.5] with x + z > −9.5) so the press stays readable.
 */
export const STORED_CARS: [YardCarKey, number, number, number, boolean][] = [
  ['carSuv', -2.9, -6.6, 0.1, false],
  ['carHatch', -4.2, -9.8, 0.25, false],
  ['carVan', -1.0, -9.4, -0.12, true],
  ['carLux', 1.8, -9.9, -0.2, false],
  ['car', 6.8, -5.8, 0.18, false],
  ['carTruck', 9.4, -5.8, -0.08, true],
];

/** One stack of flattened wheelless bodies (bottom → top): [model, rotY]; flatten = height factor. */
export const BODY_STACK = { x: 4.4, z: -10.0, flatten: 0.62, bodies: [['carTruck', 0.05], ['car', -0.16], ['carHatch', 0.2]] as [YardCarKey, number][] };

/**
 * Compact scrap piles from Car Kit debris: centre [x, z] + pieces [key, dx, dz, rotY, laidFlat].
 * Pieces are placed in order; each rests on the highest earlier piece under its footprint (or the ground).
 */
export const SCRAP_PILES: { at: [number, number]; pieces: [ScrapKey, number, number, number, boolean][] }[] = [
  // by the workshop
  { at: [-5.4, -5.2], pieces: [['drivetrain', 0, 0, 0.3, false], ['plate', 0.1, 0.2, 0.5, false], ['door', -0.1, -0.3, 1.2, true], ['bumper', 0.5, 0.5, 1.9, false], ['tire', -0.6, 0.6, 0, true]] },
  // right of the terminal, off the pad
  { at: [14.6, -0.6], pieces: [['plate', 0, 0, 0.2, false], ['door', 0.1, 0.1, 2.3, true], ['bumper', -0.2, 1.1, 0.4, false], ['drivetrain', 1.2, -0.9, 1.4, false]] },
  // front-left, beside the access road
  { at: [-11.8, 5.6], pieces: [['door', 0, 0, 0.6, true], ['plate', 0.2, -0.1, 1.1, false], ['tire', 1.0, 0.7, 0, true], ['bumper', -0.6, -1.0, 2.6, false]] },
];

/** Packed-earth storage lot behind the fence + spur from the access road around the fence end: [w, d, x, z]. */
export const LOT_PATCHES: [number, number, number, number][] = [
  [24, 9, 2.0, -8.4],
  [3.2, 8.6, -11.9, -4.2],
];

const _b = new THREE.Box3();

/** Drops `o` (already rotated, at its x/z) onto the highest earlier box under its footprint. */
export function settle(o: THREE.Object3D, under: THREE.Box3[]) {
  o.position.y = 0;
  o.updateMatrixWorld(true);
  _b.setFromObject(o);
  let base = 0;
  for (const b of under) {
    const ox = Math.min(_b.max.x, b.max.x) - Math.max(_b.min.x, b.min.x);
    const oz = Math.min(_b.max.z, b.max.z) - Math.max(_b.min.z, b.min.z);
    if (ox > 0.15 && oz > 0.15) base = Math.max(base, b.max.y);
  }
  o.position.y = base - _b.min.y;
  o.updateMatrixWorld(true);
  under.push(new THREE.Box3().setFromObject(o));
}
