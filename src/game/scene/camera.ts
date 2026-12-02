import * as THREE from 'three';
import { WHEELS, type GameState } from '../state/types';
import { saleValue } from '../state/logic';
import type { World, Zone } from './World';

/**
 * Task 013: game camera framing. Fixed orthographic isometric direction; the frame is fitted into the canvas area
 * left free by the HUD (top panel + notices, bottom buttons), so active targets are never under the HUD.
 * Desktop / landscape: one overview of the active zones. Portrait: if that overview would be too small to read,
 * the frame follows the stage of the existing loop (smooth move, held while a finger/mouse button is down).
 */

export const ISO = new THREE.Vector3(1, 1, 1).normalize();
/** Overview scale (CSS px per metre) below which a portrait screen switches to the stage focus. */
const READABLE_PX_PER_M = 34;
/** Stage focus never zooms in further than this (keeps context around the target). */
const MAX_PX_PER_M = 62;
/** Desktop: the workshop is added to the overview only if the active zone keeps ≥ this share of its scale. */
const GARAGE_KEEP = 0.8;
/** Below this canvas height (phone landscape) every pixel goes to the active zones: no workshop in the frame. */
const SHORT_H = 500;
const MARGIN = 1.06;
const DIST = 60;
/** Minimum radius of a wheel tap target, CSS px (≈ 44 px diameter). */
export const TOUCH_RADIUS = 22;

export type Focus = 'overview' | 'intake' | 'toPress' | 'press' | 'sale';
const FOCUS_ZONES: Record<Exclude<Focus, 'overview'>, Zone[]> = {
  intake: ['intake', 'pallet'], // wheels fly to the pallet
  toPress: ['intake', 'pallet', 'press'], // tap the car, it moves into the press
  press: ['press', 'skip'], // the bale lands in the skip
  sale: ['skip', 'terminal'], // the terminal sells (the HUD button too)
};
const OVERVIEW: Zone[] = ['intake', 'pallet', 'press', 'skip', 'terminal'];

/** Stage of the existing loop → what the player needs to see. */
export function stageFocus(s: GameState): Focus {
  const c = s.car;
  if (!c) return saleValue(s) > 0 ? 'sale' : 'overview';
  if (c.stage === 'arriving') return 'intake';
  if (c.stage === 'parked') return c.wheelsRemoved.length < WHEELS.length ? 'intake' : 'toPress';
  return 'press';
}

/** Free canvas area (CSS px, canvas-relative) between the HUD top panel/notices and the bottom buttons. */
export interface Avail {
  x: number;
  y: number;
  w: number;
  h: number;
}
export function hudAvail(canvas: HTMLCanvasElement): Avail {
  const c = canvas.getBoundingClientRect();
  let top = 0, bottom = c.height, right = c.width;
  for (const el of document.querySelectorAll('.hud .top, .hud .notice')) {
    const r = el.getBoundingClientRect();
    if (r.height) top = Math.max(top, r.bottom - c.top + 6);
  }
  const b = document.querySelector('.hud .bottom')?.getBoundingClientRect();
  if (b?.height) {
    // short landscape: the buttons are a column on the right; otherwise a row at the bottom
    if (b.left - c.left > c.width / 2) right = b.left - c.left - 6;
    else bottom = Math.min(bottom, b.top - c.top - 6);
  }
  // a HUD bigger than the screen (tiny iframe) must not invert the frame: fall back to the whole canvas
  if (bottom - top < c.height * 0.4 || right < c.width * 0.5) return { x: 0, y: 0, w: c.width, h: c.height };
  return { x: 0, y: top, w: right, h: bottom - top };
}

export interface View {
  target: THREE.Vector3;
  zoom: number;
}

const _right = new THREE.Vector3();
const _up = new THREE.Vector3();
{
  const m = new THREE.Matrix4().lookAt(ISO, new THREE.Vector3(), new THREE.Vector3(0, 1, 0));
  _right.setFromMatrixColumn(m, 0);
  _up.setFromMatrixColumn(m, 1);
}

/** The 8 corners of a box. */
export const corners = (b: THREE.Box3) =>
  Array.from({ length: 8 }, (_, i) => new THREE.Vector3(i & 1 ? b.max.x : b.min.x, i & 2 ? b.max.y : b.min.y, i & 4 ? b.max.z : b.min.z));

/**
 * Screen silhouette of an object under the fixed iso direction: its extreme vertices along screen ±right/±up
 * (exact, unlike a world AABB, whose empty corners would cost scale).
 */
export function silhouette(o: THREE.Object3D): THREE.Vector3[] {
  o.updateMatrixWorld(true);
  const best: [number, THREE.Vector3 | null][] = [[-Infinity, null], [-Infinity, null], [-Infinity, null], [-Infinity, null]];
  const p = new THREE.Vector3();
  o.traverse((n) => {
    const m = n as THREE.Mesh;
    const pos = m.isMesh ? m.geometry.attributes.position : null;
    if (!pos) return;
    for (let i = 0; i < pos.count; i++) {
      p.fromBufferAttribute(pos, i).applyMatrix4(m.matrixWorld);
      const r = p.dot(_right), u = p.dot(_up);
      [r, -r, u, -u].forEach((d, k) => d > best[k][0] && (best[k] = [d, p.clone()]));
    }
  });
  return best.flatMap(([, v]) => (v ? [v] : []));
}

/** Fits world points into the `avail` rectangle of a w×h canvas: their screen bounds are centred in the rectangle. */
export function fitView(points: THREE.Vector3[], avail: Avail, w: number, h: number, maxZoom = Infinity): View {
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity, depth = 0;
  for (const p of points) {
    const x = p.dot(_right), y = p.dot(_up);
    minX = Math.min(minX, x); maxX = Math.max(maxX, x);
    minY = Math.min(minY, y); maxY = Math.max(maxY, y);
    depth += p.dot(ISO) / points.length;
  }
  const zoom = Math.min(maxZoom, Math.min(avail.w / (maxX - minX), avail.h / (maxY - minY)) / MARGIN);
  // screen offset of the free area's centre from the canvas centre (px, +x right, +y up)
  const dx = avail.x + avail.w / 2 - w / 2;
  const dy = h / 2 - (avail.y + avail.h / 2);
  const cx = (minX + maxX) / 2 - dx / zoom;
  const cy = (minY + maxY) / 2 - dy / zoom;
  const target = new THREE.Vector3().addScaledVector(_right, cx).addScaledVector(_up, cy).addScaledVector(ISO, depth);
  return { target, zoom };
}

const pointsOf = (world: World, zones: Zone[]) => zones.flatMap((z) => world.zones.get(z) ?? []);

/** Desired view for the current state and screen; `focus` says which zones it frames. */
export function desiredView(world: World, s: GameState, avail: Avail, w: number, h: number): View & { focus: Focus } {
  const active = pointsOf(world, OVERVIEW);
  const overview = fitView(active, avail, w, h);
  const portrait = h > w;
  if (portrait && overview.zoom < READABLE_PX_PER_M) {
    const focus = stageFocus(s);
    if (focus !== 'overview') return { ...fitView(pointsOf(world, FOCUS_ZONES[focus]), avail, w, h, MAX_PX_PER_M), focus };
    return { ...overview, focus };
  }
  // desktop / landscape: show the workshop too (not under the top panel) when it costs little scale
  if (!portrait && h >= SHORT_H && world.zones.has('garage')) {
    const withGarage = fitView(pointsOf(world, [...OVERVIEW, 'garage']), avail, w, h);
    if (withGarage.zoom >= overview.zoom * GARAGE_KEEP) return { ...withGarage, focus: 'overview' };
  }
  return { ...overview, focus: 'overview' };
}

/** Places the ortho camera for a view (fixed iso direction, frustum in CSS px as set by R3F). */
export function applyView(cam: THREE.OrthographicCamera, v: View) {
  cam.position.copy(v.target).addScaledVector(ISO, DIST);
  cam.up.set(0, 1, 0);
  cam.lookAt(v.target);
  cam.near = 0.1;
  cam.far = DIST * 3;
  cam.zoom = v.zoom;
  cam.updateProjectionMatrix();
  cam.updateMatrixWorld(true);
}

/** Pointers currently down anywhere on the page: the camera never moves under an active gesture. */
export const gesture = {
  down: new Set<number>(),
  get active() {
    return this.down.size > 0;
  },
  install() {
    const on = (e: PointerEvent) => gesture.down.add(e.pointerId);
    const off = (e: PointerEvent) => gesture.down.delete(e.pointerId);
    const reset = () => gesture.down.clear();
    window.addEventListener('pointerdown', on, true);
    window.addEventListener('pointerup', off, true);
    window.addEventListener('pointercancel', off, true);
    window.addEventListener('blur', reset);
    return () => {
      window.removeEventListener('pointerdown', on, true);
      window.removeEventListener('pointerup', off, true);
      window.removeEventListener('pointercancel', off, true);
      window.removeEventListener('blur', reset);
    };
  },
};
