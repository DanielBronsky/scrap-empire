import { PALETTE } from '../styling/materialLibrary';

/**
 * Demo junkyard composed only of downloaded assets (+ flat primitive ground pads).
 * World unit = 1 m. Packs use different units (Kenney ≈ tiles, Anker/Quaternius FBX = cm),
 * so every placement is sized by a target dimension instead of a pack-wide factor.
 */
export interface Placement {
  model: string;
  x: number;
  z: number;
  /** Degrees around Y. */
  rot?: number;
  /** Target size: longest horizontal side (length) or height, in metres. */
  length?: number;
  height?: number;
  /** Place on top of another placement (index into YARD_PLACEMENTS). */
  on?: number;
}

export interface Pad {
  color: string;
  /** Centre x, centre z, width (x), depth (z). */
  rect: [number, number, number, number];
  y: number;
}

/** Framing radius for the fixed isometric camera (the yard is ~37 × 27 m). */
export const YARD_RADIUS = 19;

export const YARD_PADS: Pad[] = [
  { color: PALETTE.vegetation, rect: [0, 0, 140, 140], y: -0.03 },
  { color: PALETTE.concrete, rect: [0, -1, 37, 27], y: 0 },
  { color: PALETTE.asphalt, rect: [8.5, 6, 18, 11], y: 0.01 },
  { color: PALETTE.asphalt, rect: [0, 16, 140, 6], y: 0.005 },
];

const P: Placement[] = [];
const add = (p: Placement) => P.push(p) - 1;

// --- Buildings & storage (back row)
add({ model: 'city-kit-industrial/building-i', x: -10, z: -9, length: 13 });
add({ model: 'city-kit-industrial/building-j', x: 3, z: -10, length: 10 });
const containerA = add({ model: 'city-kit-industrial/shipping-container-a', x: 12.5, z: -10, rot: 90, length: 6 });
add({ model: 'city-kit-industrial/shipping-container-b', x: 15.3, z: -10, rot: 90, length: 6 });
add({ model: 'city-kit-industrial/shipping-container-c', x: 12.5, z: -10, rot: 90, length: 6, on: containerA });
add({ model: 'construction-pack/crane', x: -16, z: -12.5, height: 14 });

// --- Processing line: hopper → conveyors → machine, magnet crane, skip
add({ model: 'factory-kit/hopper-high-square', x: -12.2, z: -2, height: 3.2 });
for (const x of [-9.5, -7, -4.5]) add({ model: 'factory-kit/conveyor-long-stripe-sides', x, z: -2, length: 2.5 });
add({ model: 'factory-kit/machine', x: -1.4, z: -2, length: 3 });
add({ model: 'factory-kit/crane-magnet', x: 3.6, z: -3, height: 5 });
add({ model: 'construction-pack/skip', x: 8.5, z: -3, length: 4 });
add({ model: 'construction-pack/container', x: -15.5, z: 4, rot: 90, length: 6 });

// --- Vehicles waiting for dismantling (asphalt pad)
const sedan = add({ model: 'car-kit/sedan', x: 3.8, z: 3.8, rot: 25, length: 4.3 });
add({ model: 'car-kit/taxi', x: 3.8, z: 3.8, rot: 40, length: 4.3, on: sedan });
add({ model: 'car-kit/hatchback-sports', x: 8.4, z: 3.4, rot: -15, length: 4 });
add({ model: 'car-kit/suv', x: 12.6, z: 4.4, rot: 200, length: 4.5 });
add({ model: 'car-kit/van', x: 15.6, z: 8.6, rot: 95, length: 4.8 });
add({ model: 'car-kit/police', x: 11, z: 9.2, rot: 160, length: 4.3 });
const normal1 = add({ model: 'lowpoly-cars/normalcar1', x: 6.4, z: 8.8, rot: 70, length: 4.3 });
add({ model: 'lowpoly-cars/suv', x: 6.4, z: 8.8, rot: 100, length: 4.6, on: normal1 });
add({ model: 'lowpoly-cars/normalcar2', x: 1.6, z: 8.6, rot: -40, length: 4.3 });

// --- Trucks & machinery
add({ model: 'car-kit/truck', x: -8.5, z: 6.5, rot: 90, length: 7 });
add({ model: 'car-kit/garbage-truck', x: -3.2, z: 3.2, rot: -25, length: 7.2 });
add({ model: 'car-kit/tractor-shovel', x: 6.8, z: 0.2, rot: 220, length: 5 });

// --- Scrap & parts
const tire = add({ model: 'car-kit/wheel-dark', x: 16.2, z: -3.2, length: 0.8 });
add({ model: 'car-kit/wheel-dark', x: 16.2, z: -3.2, length: 0.8, on: tire });
add({ model: 'car-kit/wheel-dark', x: 17.1, z: -2.4, length: 0.8 });
add({ model: 'car-kit/debris-tire', x: 9.6, z: 0.9, length: 0.8 });
add({ model: 'car-kit/debris-door', x: 6.9, z: 6.4, rot: 30, length: 1.5 });
add({ model: 'car-kit/debris-bumper', x: 13.4, z: 1.6, rot: 10, length: 1.8 });
add({ model: 'car-kit/debris-plate-a', x: 2.4, z: 1.2, rot: 50, length: 1.3 });

// --- Yard props
for (const [x, z] of [[16.6, -6.2], [17.4, -5.4], [16.5, -4.7]]) add({ model: 'construction-pack/barrel-a', x, z, height: 0.95 });
add({ model: 'construction-pack/barrel-b', x: -6.4, z: -5.3, height: 0.95 });
const pallet = add({ model: 'construction-pack/pallet', x: -3, z: -5.6, length: 1.2 });
add({ model: 'construction-pack/pallet', x: -3, z: -5.6, length: 1.2, on: pallet });
const pallet2 = add({ model: 'construction-pack/pallet', x: -1.5, z: -5.6, length: 1.2 });
add({ model: 'construction-pack/cement-bag-a', x: -1.5, z: -5.6, length: 0.8, on: pallet2 });
add({ model: 'construction-pack/gas-tanks-b', x: -5, z: -5.9, height: 1.5 });
add({ model: 'construction-pack/wheelbarrow', x: 0.8, z: -5, rot: 30, length: 1.5 });
add({ model: 'construction-pack/work-light-a', x: -16.5, z: -2.5, height: 2.2 });
add({ model: 'construction-pack/toilet-a', x: 17, z: -13.4, height: 2.3 });
for (const x of [-1.6, 1.6]) add({ model: 'construction-pack/cone-a', x, z: 12.9, height: 0.7 });

// --- Perimeter fence with a gate at the front
for (let x = -16.5; x <= 16.5; x += 3) add({ model: 'construction-pack/fence-a', x, z: -14.3, length: 3 });
for (let z = -12.8; z <= 10.8; z += 3) {
  add({ model: 'construction-pack/fence-a', x: -18.3, z, rot: 90, length: 3 });
  add({ model: 'construction-pack/fence-a', x: 18.3, z, rot: 90, length: 3 });
}
for (const x of [-16.5, -13.5, -10.5, -7.5, -4.5, 4.5, 7.5, 10.5, 13.5, 16.5]) {
  add({ model: 'construction-pack/fence-b', x, z: 12.3, length: 3 });
}
add({ model: 'construction-pack/fence-gate', x: 0, z: 12.3, height: 2.2 });

export const YARD_PLACEMENTS: readonly Placement[] = P;
