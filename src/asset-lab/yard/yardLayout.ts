import * as THREE from 'three';
import { PALETTE } from '../styling/materialLibrary';

/**
 * Demo junkyard composed only of downloaded assets (+ flat primitive ground pads and paint lines).
 * World unit = 1 m. Every model is sized by the shared scale metadata (src/assets/scale.ts);
 * placements only set position, rotation, stacking and the styled atlas variant.
 *
 * Camera looks from +X/+Z (isometric), so tall things stand at the back (−Z) and left (−X);
 * the front-right is the vehicle intake. The centre stays open for future gameplay.
 */
export interface Placement {
  model: string;
  x: number;
  z: number;
  /** Degrees around Y. */
  rot?: number;
  /** Degrees around the model's own Z axis, applied before `rot` (e.g. tyres lying flat). */
  tilt?: number;
  /** Place on top of another placement (index into YARD_PLACEMENTS). */
  on?: number;
  /** Styled atlas variant id (derived-assets), 'original', or default for the model. */
  atlas?: string;
  /** Object name for checks (important objects must stay inside the camera view). */
  name?: string;
}

export interface Rect {
  color: string;
  /** Centre x, centre z, width (x), depth (z). */
  rect: [number, number, number, number];
  y: number;
  roughness?: number;
}

/** Yard interior (fence line): x ∈ [−HX, HX], z ∈ [−HZ, HZ]. */
const HX = 19.4;
const HZ = 15.25;
/** Vehicle gate in the front fence: centre x and opening width. */
const GATE_X = 3;
const GATE_W = 6;

/** Fixed framing volume for the isometric camera: yard, fence, gate apron and tallest buildings. */
export const YARD_FRAME = new THREE.Box3(new THREE.Vector3(-HX - 0.6, 0, -HZ - 0.6), new THREE.Vector3(HX + 0.6, 6.5, HZ + 2.2));
/** Light/shadow radius for the yard. */
export const YARD_RADIUS = 24;
/** Objects that must be fully visible in the initial view (checked by scripts/verify-lab.mjs). */
export const YARD_KEY_OBJECTS = ['office', 'hopper', 'press', 'gantry-crane', 'loader', 'garbage-truck', 'containers', 'gate-left', 'gate-right'];

const PAINT_WHITE = '#E9E6DF';
const PAINT_YELLOW = PALETTE.yellow;
const LINE = 0.12;

export const YARD_PADS: Rect[] = [
  { color: PALETTE.vegetation, rect: [0, 0, 160, 160], y: -0.04, roughness: 1 },
  // public road + driveway
  { color: '#5E666E', rect: [0, 20.5, 160, 6.5], y: -0.02 },
  { color: PALETTE.asphalt, rect: [GATE_X, 16.6, GATE_W + 1, 2.8], y: -0.01 },
  // yard slab, intake asphalt, driving lane
  { color: PALETTE.concrete, rect: [0, 0, HX * 2, HZ * 2], y: 0 },
  { color: PALETTE.asphalt, rect: [13.2, 8.9, 12.4, 12.7], y: 0.01 },
  { color: PALETTE.asphalt, rect: [GATE_X, 6.5, GATE_W, 17.5], y: 0.012 },
];

/** Thin paint lines on top of the pads. */
export const YARD_LINES: Rect[] = (() => {
  const lines: Rect[] = [];
  const add = (color: string, x: number, z: number, w: number, d: number) => lines.push({ color, rect: [x, z, w, d], y: 0.02 });
  // road centre dashes
  for (let x = -78; x <= 78; x += 5) add(PAINT_WHITE, x, 20.5, 2.4, 0.16);
  // intake parking: 2 rows × 4 bays (2.9 m wide, 5.4 m deep), back to back
  for (const z of [3, 5.9, 8.8, 11.7, 14.6]) add(PAINT_WHITE, 13.3, z, 11.4, LINE);
  add(PAINT_WHITE, 13.3, 8.8, LINE, 11.6);
  // dismantling bay (kept free for gameplay) — yellow outline
  const outline = (x0: number, z0: number, x1: number, z1: number, color = PAINT_YELLOW) => {
    add(color, (x0 + x1) / 2, z0, x1 - x0, LINE * 1.5);
    add(color, (x0 + x1) / 2, z1, x1 - x0, LINE * 1.5);
    add(color, x0, (z0 + z1) / 2, LINE * 1.5, z1 - z0);
    add(color, x1, (z0 + z1) / 2, LINE * 1.5, z1 - z0);
  };
  outline(-9.5, 3, -1.2, 11.5);
  // processing line safety zone
  outline(-13.2, -9.2, 6.4, -3.8);
  // scrap storage bays
  for (const [x0, x1] of [[7.6, 11.2], [11.6, 15.4], [15.8, 18.9]]) outline(x0, -8.6, x1, -3.4);
  return lines;
})();

const P: Placement[] = [];
const add = (p: Placement) => P.push(p) - 1;

// --- Office + storage containers along the back fence
add({ model: 'city-kit-industrial/building-j', x: -14.2, z: -11.2, rot: 90, name: 'office' });
const c1 = add({ model: 'city-kit-industrial/shipping-container-a', x: 9.6, z: -13.3, rot: 90, name: 'containers' });
add({ model: 'city-kit-industrial/shipping-container-b', x: 15.7, z: -13.3, rot: 90 });
add({ model: 'city-kit-industrial/shipping-container-c', x: 9.6, z: -13.3, rot: 90, on: c1 });
add({ model: 'city-kit-industrial/shipping-container-b', x: 3.5, z: -13.3, rot: 90, atlas: 'scrap-container-rust' });

// --- Processing line: hopper → conveyors → press, overhead gantry crane, output skip
add({ model: 'factory-kit/hopper-high-square', x: -11, z: -6.5, name: 'hopper' });
for (const x of [-8.6, -5.6, -2.6]) add({ model: 'factory-kit/conveyor-long-stripe-sides', x, z: -6.5 });
add({ model: 'factory-kit/machine', x: 0.4, z: -6.5, rot: 90, name: 'press' });
add({ model: 'factory-kit/crane', x: -5.6, z: -6.5, rot: 90, name: 'gantry-crane' });
add({ model: 'construction-pack/skip', x: 3.9, z: -6.5, rot: 90 });

// --- Loader working between processing and the open centre
add({ model: 'car-kit/tractor-shovel', x: -6.5, z: -1.4, rot: 250, name: 'loader' });

// --- Dismantling bay: one car being stripped, parts laid out
add({ model: 'lowpoly-cars/normalcar2', x: -5.4, z: 7.2, rot: 90 });
add({ model: 'car-kit/debris-door', x: -8.2, z: 5.2, rot: 90 });
add({ model: 'car-kit/debris-tire', x: -2.4, z: 4.4 });
add({ model: 'car-kit/debris-bumper', x: -5.4, z: 10.3 });

// --- Intake parking (front right): vehicles waiting, two bays left free
const bayZ = [4.45, 7.35, 10.25, 13.15];
add({ model: 'car-kit/sedan', x: 16.2, z: bayZ[0], rot: 90 });
add({ model: 'lowpoly-cars/normalcar1', x: 16.2, z: bayZ[1], rot: 90 });
add({ model: 'car-kit/suv', x: 16.2, z: bayZ[2], rot: 90 });
add({ model: 'lowpoly-cars/taxi', x: 16.2, z: bayZ[3], rot: 90 });
add({ model: 'car-kit/hatchback-sports', x: 10.4, z: bayZ[0], rot: -90 });
add({ model: 'lowpoly-cars/suv', x: 10.4, z: bayZ[2], rot: -90 });
add({ model: 'car-kit/van', x: 10.4, z: bayZ[3], rot: -90 });

// --- Trucks + crew hut (left)
add({ model: 'car-kit/garbage-truck', x: -16.4, z: 8.4, name: 'garbage-truck' });
add({ model: 'car-kit/truck', x: -12.6, z: 8.4 });
add({ model: 'construction-pack/container', x: -15.6, z: -2.8 });
add({ model: 'construction-pack/toilet-a', x: -18.4, z: 0.6, rot: 90 });
add({ model: 'construction-pack/gas-tanks-b', x: -12.6, z: -3.9 });

// --- Scrap storage bays (right): tyres · steel · drums
for (const [x, z, n] of [[8.5, -4.6, 4], [10.2, -4.6, 3], [8.5, -6.3, 3], [10.2, -6.3, 2], [8.5, -7.8, 1]]) {
  let below = add({ model: 'car-kit/wheel-dark', x, z, tilt: 90 });
  for (let i = 1; i < n; i++) below = add({ model: 'car-kit/wheel-dark', x, z, tilt: 90, rot: i * 25, on: below });
}
add({ model: 'construction-pack/steel-b', x: 13.5, z: -6 });
add({ model: 'construction-pack/barrel-b', x: 16.6, z: -7.2 });
for (const [x, z] of [[17.9, -7.3], [16.5, -5.2], [17.6, -4.4]]) add({ model: 'construction-pack/barrel-a', x, z });

// --- Small props near work areas
const pallet = add({ model: 'construction-pack/pallet', x: -0.4, z: -10.2 });
add({ model: 'construction-pack/cement-bag-a', x: -0.4, z: -10.2, on: pallet });
add({ model: 'construction-pack/pallet', x: 1.2, z: -10.2 });
add({ model: 'construction-pack/wheelbarrow', x: -10, z: 1.6, rot: 30 });
for (const x of [GATE_X - GATE_W / 2 - 0.4, GATE_X + GATE_W / 2 + 0.4]) add({ model: 'construction-pack/cone-a', x, z: HZ + 1.2 });

// --- Perimeter fence: solid panels at the back/left, mesh panels at the front/right (camera side)
function fenceRun(model: string, from: [number, number], to: [number, number], panel: number, rot: number, skip?: (x: number, z: number) => boolean) {
  const len = Math.hypot(to[0] - from[0], to[1] - from[1]);
  const n = Math.ceil(len / panel - 0.02);
  for (let i = 0; i < n; i++) {
    const t = (i + 0.5) / n;
    const x = from[0] + (to[0] - from[0]) * t;
    const z = from[1] + (to[1] - from[1]) * t;
    if (!skip?.(x, z)) add({ model, x, z, rot });
  }
}
const FENCE_A = 2.773; // construction-pack/fence-a panel length after normalization (m)
const FENCE_B = 2.477; // construction-pack/fence-b
fenceRun('construction-pack/fence-a', [-HX, -HZ], [HX, -HZ], FENCE_A, 90);
fenceRun('construction-pack/fence-a', [-HX, -HZ], [-HX, HZ], FENCE_A, 0);
fenceRun('construction-pack/fence-b', [HX, -HZ], [HX, HZ], FENCE_B, 0);
fenceRun('construction-pack/fence-b', [-HX, HZ], [HX, HZ], FENCE_B, 90, (x) => Math.abs(x - GATE_X) < GATE_W / 2);
add({ model: 'construction-pack/fence-gate', x: GATE_X - GATE_W / 2 - 0.4, z: HZ, rot: 90, name: 'gate-left' });
add({ model: 'construction-pack/fence-gate', x: GATE_X + GATE_W / 2 + 0.4, z: HZ, rot: 90, name: 'gate-right' });

export const YARD_PLACEMENTS: readonly Placement[] = P;
