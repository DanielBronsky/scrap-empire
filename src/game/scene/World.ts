import * as THREE from 'three';
import { LAYOUT, TIMING } from '../config';
import type { Action } from '../state/logic';
import { WHEELS, type CarStage, type GameState, type WheelId } from '../state/types';
import { PALETTE } from '../../asset-lab/styling/materialLibrary';
import type { AssetKey, Template, Templates } from './assets';
import { buildPress, type Press } from './press';
import { DECOR, TYRE_STACKS, dryRecolor, inert, sandGround, sandMaterial, type DesertTextures } from './desert';
import { applyWear } from './wear';
import { BODY_STACK, GARAGE, LOT_PATCHES, SCRAP_PILES, STORED_CARS, rest, settle, type YardCarKey } from './yard';
import { corners, silhouette } from './camera';
import { conditionMaterial, conditionOf, type BodyFrame, type CarCondition } from './carCondition';

const v3 = (a: readonly number[]) => new THREE.Vector3(a[0], a[1], a[2]);
const ease = (t: number) => t * t * (3 - 2 * t);
const easeIn = (t: number) => t * t;
const clamp01 = (t: number) => Math.min(1, Math.max(0, t));

export type Actionable = { kind: 'wheel'; wheel: WheelId } | { kind: 'car' } | { kind: 'press' } | { kind: 'terminal' };

/** Task 013: world-space boxes of the active zones (camera focus). `garage` = back-left workshop (desert look only). */
export type Zone = 'intake' | 'pallet' | 'press' | 'skip' | 'terminal' | 'garage';
/** A wheel's tap target on screen (CSS px, client coords): centre and radius. */
export interface WheelTarget {
  wheel: WheelId;
  x: number;
  y: number;
  r: number;
}

type CarAnim =
  | { kind: 'drive'; t: number }
  | { kind: 'toPress'; t: number }
  | { kind: 'crush'; t: number; bale: THREE.Mesh | null };

interface CarVis {
  id: string;
  root: THREE.Group;
  body: THREE.Mesh;
  condition: CarCondition | null;
  wheels: Map<WheelId, THREE.Object3D>;
  removed: Set<WheelId>;
  at: 'intake' | 'press';
  /** 0 = on its wheels, 1 = body lowered to the ground (all wheels off). */
  lower: number;
  anim: CarAnim | null;
}

interface Flight {
  obj: THREE.Object3D;
  delay: number;
  t: number;
  from: THREE.Vector3;
  fromQ: THREE.Quaternion;
  to: THREE.Vector3;
}

const _box = new THREE.Box3();
const FLAT = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, Math.PI / 2));
const BALE = { x: 0.8, y: 0.55, z: 1.3 };
const MAX_PILE = 12;
/** Colour multiplier for stored hulks: dusty, less saturated than the active car (which stays the focus). */
const DUST = '#c9b29a';

/**
 * Imperative scene controller. Reads the authoritative state (sync) and animates the difference;
 * it changes state only through `dispatch` when a feedback animation finishes (arrival, crush).
 * Nothing here is persisted.
 */
export class World {
  readonly root = new THREE.Group();
  camera: THREE.Camera | null = null;
  /** Set by the canvas; read only by dev stats (draw calls / triangles of the last frame). */
  renderer: THREE.WebGLRenderer | null = null;
  readonly press: Press;
  private car: CarVis | null = null;
  private flights: Flight[] = [];
  private hits = new Map<WheelId, THREE.Mesh>();
  private wheelPile: THREE.Object3D[] = [];
  private balePile: THREE.Mesh[] = [];
  private arrow: THREE.Mesh;
  private state: GameState;
  private time = 0;
  private disposables: { dispose(): void }[] = [];
  private baleGeo = new THREE.BoxGeometry(BALE.x, BALE.y, BALE.z);
  private baleMat = new THREE.MeshStandardMaterial({ color: PALETTE.rust, roughness: 0.75, metalness: 0.45 });
  private wheelTemplate: THREE.Object3D;
  /** Car body bounds in car space (metres): min/max Y of the `body` node. */
  readonly body: { minY: number; maxY: number; size: THREE.Vector3 };
  private wheelThickness: number;
  private palletTop: number;
  /** Task 007: one shared body material per condition (desert look only), built on first use. */
  private conditionMats = new Map<CarCondition, THREE.Material>();
  private bodyFrame: BodyFrame;
  /** Number of decor objects placed (desert look only; never interactive). */
  decorCount = 0;
  /** Task 014: shared worn / dry-recoloured / dusty materials (critical yard + deferred decor), freed in dispose. */
  private worn = new Map<string, THREE.Material>();
  private dry = new Map<string, THREE.Material>();
  /** Task 014: deferred decor placed (once). */
  private decorAdded = false;
  /** Task 014: set while the canvas picker listens for taps (controls-ready condition). */
  inputBound = false;
  /** Task 013: active zones for camera framing as world points (built once; layout is static). */
  readonly zones = new Map<Zone, THREE.Vector3[]>();

  /** `desert` = Task 006 visual preset textures; null = classic Phase 2.0 look. */
  /** `t` = critical templates (assets.ts criticalKeys); decor arrives later through addDecor. */
  constructor(
    private t: Templates,
    initial: GameState,
    private dispatch: (a: Action) => boolean,
    private desert: DesertTextures | null = null,
  ) {
    this.state = initial;
    this.disposables.push(this.baleGeo, this.baleMat);
    if (desert) {
      // crushed metal: the rust sheet on the bale faces, toned down to sit with the low-poly palette
      this.baleMat.map = desert.rust;
      this.baleMat.color.set('#c79a7c');
      this.disposables.push(desert.sand, desert.sandNormal, desert.rust);
    }
    const carT = this.tpl('car').root;
    carT.updateMatrixWorld(true);
    const bodyNode = carT.getObjectByName('body')!;
    const bb = new THREE.Box3().setFromObject(bodyNode);
    this.body = { minY: bb.min.y, maxY: bb.max.y, size: bb.getSize(new THREE.Vector3()) };
    const bodyGeo = (bodyNode as THREE.Mesh).geometry;
    bodyGeo.computeBoundingBox();
    this.bodyFrame = { scale: bodyNode.getWorldScale(new THREE.Vector3()).y, minY: bodyGeo.boundingBox!.min.y, maxY: bodyGeo.boundingBox!.max.y };

    // Loose wheel: same mesh as on the car, car scale baked in, re-centred (Kenney wheel meshes are
    // offset from their node origin), so the group origin is the wheel centre and its frame = node frame.
    const wheelNode = carT.getObjectByName('wheel-front-left')!;
    const inner = wheelNode.clone(true);
    inner.position.set(0, 0, 0);
    inner.quaternion.identity();
    inner.scale.copy(wheelNode.getWorldScale(new THREE.Vector3()));
    inner.updateMatrixWorld(true);
    inner.position.copy(new THREE.Box3().setFromObject(inner).getCenter(new THREE.Vector3()).negate());
    this.wheelTemplate = new THREE.Group().add(inner);
    const flat = this.wheelTemplate.clone(true);
    flat.quaternion.copy(FLAT);
    flat.updateMatrixWorld(true);
    const wb = new THREE.Box3().setFromObject(flat);
    this.wheelThickness = wb.max.y - wb.min.y;
    this.palletTop = this.tpl('pallet').size.y;

    this.press = buildPress(this.body.maxY);
    this.press.group.position.copy(v3(LAYOUT.press));
    this.press.group.userData.action = { kind: 'press' } satisfies Actionable;
    this.disposables.push(this.press);

    this.buildYard();

    const arrowGeo = new THREE.ConeGeometry(0.35, 0.7, 4).rotateX(Math.PI);
    const arrowMat = new THREE.MeshStandardMaterial({ color: PALETTE.yellow, emissive: PALETTE.orange, emissiveIntensity: 0.6, roughness: 0.4 });
    this.arrow = new THREE.Mesh(arrowGeo, arrowMat);
    this.arrow.visible = false;
    this.root.add(this.arrow);
    this.disposables.push(arrowGeo, arrowMat);

    const ringGeo = new THREE.TorusGeometry(0.62, 0.06, 8, 32);
    const ringMat = new THREE.MeshBasicMaterial({ color: PALETTE.yellow });
    const hitGeo = new THREE.SphereGeometry(0.75, 12, 8);
    const hitMat = new THREE.MeshBasicMaterial({ visible: false });
    this.disposables.push(ringGeo, ringMat, hitGeo, hitMat);
    for (const w of WHEELS) {
      const hit = new THREE.Mesh(hitGeo, hitMat);
      hit.name = `hit-${w}`;
      hit.userData.action = { kind: 'wheel', wheel: w } satisfies Actionable;
      const ring = new THREE.Mesh(ringGeo, ringMat);
      ring.name = 'ring'; // faces ±Z: the car drives along X, so wheel axles point along Z
      ring.raycast = () => {}; // the sphere is the touch target
      hit.add(ring);
      hit.visible = false;
      this.hits.set(w, hit);
      this.root.add(hit);
    }
    this.buildZones();
    this.sync(initial);
  }

  private buildZones() {
    this.root.updateMatrixWorld(true);
    const byName = (n: string) => this.root.children.find((o) => o.name === n);
    const of = (o: THREE.Object3D | undefined, ...extra: THREE.Vector3[]) => [...(o ? silhouette(o) : []), ...extra];
    const [ix, , iz] = LAYOUT.intake;
    // intake bay (yellow frame) up to the floating arrow over the car
    this.zones.set('intake', corners(new THREE.Box3(new THREE.Vector3(ix - 2.6, 0, iz - 1.7), new THREE.Vector3(ix + 2.6, this.body.maxY + 1.6, iz + 1.7))));
    const pile = new THREE.Box3().setFromPoints([this.wheelSlot(0), this.wheelSlot(MAX_PILE - 1)]).expandByScalar(0.4);
    this.zones.set('pallet', of(byName('pallet'), ...corners(pile)));
    this.zones.set('press', of(this.press.group, v3(LAYOUT.press).setY(this.press.interior.bedTop + this.body.maxY + 1.8)));
    const bales = new THREE.Box3().setFromPoints([this.baleSlot(0), this.baleSlot(MAX_PILE - 1)]).expandByScalar(0.5);
    this.zones.set('skip', of(byName('skip'), ...corners(bales)));
    this.zones.set('terminal', of(byName('terminal'), v3(LAYOUT.terminal).setY(2.9)));
    const garage = byName('garage');
    if (garage) this.zones.set('garage', silhouette(garage));
  }

  private tpl(key: AssetKey): Template {
    const t = this.t[key];
    if (!t) throw new Error(`model ${key} not loaded`);
    return t;
  }

  private place(key: AssetKey, pos: THREE.Vector3, rotY = 0, action?: Actionable) {
    const o = this.tpl(key).root.clone(true);
    o.position.copy(pos);
    o.rotation.y = rotY;
    if (action) o.userData.action = action;
    this.root.add(o);
    return o;
  }

  private buildYard() {
    const flat = (w: number, d: number, x: number, z: number, y: number, color: string, rough = 0.95, material?: THREE.Material) => {
      const geo = new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2);
      const mat = material ?? new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: 0 });
      const m = new THREE.Mesh(geo, mat);
      m.position.set(x, y, z);
      m.receiveShadow = true;
      m.raycast = () => {};
      this.root.add(m);
      this.disposables.push(geo, mat);
    };
    const d = this.desert;
    if (!d) {
      flat(60, 40, 0, 1.5, -0.01, PALETTE.asphalt, 0.97);
      flat(23, 9.5, 0.5, 1.5, 0, PALETTE.concrete);
      flat(13, 3.2, -16, 0, 0.002, '#5a6168', 0.97); // access road
    } else {
      // sand everywhere (large enough for portrait and landscape framing), packed-earth work pad, dusty road
      const g = sandGround(d, 140, 70);
      g.mesh.position.y = -0.01;
      this.root.add(g.mesh);
      const road = sandMaterial(d, 52, new THREE.Color().setRGB(1.45, 1.4, 1.4), 0.35);
      this.disposables.push(g.geo, g.mat, g.mat.map!, g.mat.normalMap!, road.map!, road.normalMap!);
      const pad = new THREE.MeshStandardMaterial({ color: '#d8bf9e', roughness: 0.95, metalness: 0 });
      flat(23, 9.5, 0.5, 1.5, 0, '', 0.95, pad);
      flat(52, 3.4, -35.5, 0, 0.002, '', 0.97, road);
      // Tasks 008/012: packed-earth storage lot behind the fence + spur from the road (no interaction)
      const lot = new THREE.MeshStandardMaterial({ color: '#cfb08c', roughness: 0.97, metalness: 0 });
      for (const [w, dd, x, z] of LOT_PATCHES) flat(w, dd, x, z, 0.001, '', 0.97, lot);
    }
    // intake bay: yellow frame
    const [ix, , iz] = LAYOUT.intake;
    for (const [w, d, x, z] of [
      [5, 0.12, ix, iz - 1.6], [5, 0.12, ix, iz + 1.6], [0.12, 3.2, ix - 2.5, iz], [0.12, 3.2, ix + 2.5, iz],
    ] as const)
      flat(w, d, x, z, 0.004, PALETTE.yellow, 0.8);

    this.place('pallet', v3(LAYOUT.pallet)).userData.src = 'config.ts LAYOUT.pallet';
    this.place('skip', v3(LAYOUT.skip)).userData.src = 'config.ts LAYOUT.skip';
    this.place('terminal', v3(LAYOUT.terminal), (-3 * Math.PI) / 4, { kind: 'terminal' }).userData.src = 'config.ts LAYOUT.terminal'; // screen towards the camera
    const fence = this.tpl('fence');
    const alongX = fence.size.x >= fence.size.z;
    const step = Math.max(fence.size.x, fence.size.z);
    const fences: THREE.Object3D[] = [];
    for (let x = -10.5 + step / 2; x < 11.5; x += step) fences.push(this.place('fence', new THREE.Vector3(x, 0, -3.3), alongX ? 0 : Math.PI / 2));
    fences.forEach((f, i) => (f.userData.src = `World.ts fence row #${i}`));
    this.press.group.userData.src = "config.ts LAYOUT.press + PRESS (scene/press.ts)";
    this.root.add(this.press.group);
    if (d) this.dressDesert(d, fences);
  }

  /**
   * Task 006: wear on yard metal (never on the car), tyre stacks, workshop. Visual only, not interactive.
   * Task 014: only what the critical models allow; models-only decor comes later in addDecor.
   */
  private dressDesert(d: DesertTextures, fences: THREE.Object3D[]) {
    const worn = this.worn;
    for (const o of this.root.children) {
      if (o.name === 'skip') applyWear(o, d.rust, { amount: 0.75, height: 1.4 }, worn);
      if (o.name === 'terminal') applyWear(o, d.rust, { amount: 0.3, height: 0.6 }, worn);
    }
    for (const f of fences) applyWear(f, d.rust, { amount: 0.55, height: 1.0, scale: 0.8 }, worn);
    for (const m of this.press.group.children as THREE.Mesh[]) {
      const std = m.material as THREE.MeshStandardMaterial;
      if (std.metalness >= 0.7) continue; // polished hydraulic rod stays clean
      applyWear(m, d.rust, { amount: std.color.getHexString() === new THREE.Color(PALETTE.yellow).getHexString() ? 0.35 : 0.3, height: 0.6 }, worn);
    }
    for (const [s, [x, z, n]] of TYRE_STACKS.entries()) {
      for (let i = 0; i < n; i++) {
        const o = this.wheelTemplate.clone(true);
        o.userData.src = `desert.ts TYRE_STACKS[${s}] tyre #${i}`;
        o.position.set(x + (i % 2) * 0.05, this.wheelThickness * (i + 0.5), z);
        o.quaternion.copy(FLAT);
        inert(o);
        o.userData.decor = true;
        this.root.add(o);
      }
      this.decorCount++;
    }
    // workshop: critical in the desert look (it is a camera zone, see camera.ts)
    const garage = this.place('garage', new THREE.Vector3(GARAGE[0], 0, GARAGE[1]), GARAGE[2]);
    garage.scale.setScalar(GARAGE[3]);
    garage.userData.src = 'yard.ts GARAGE';
    applyWear(garage, d.rust, { amount: 0.4, height: 1.2 }, worn);
    this.inertDecor(garage);
  }

  private inertDecor(o: THREE.Object3D) {
    inert(o);
    o.userData.decor = true;
    this.decorCount++;
  }

  /**
   * Task 014: deferred decor (desert look only) — Task 006 stones/grass/debris and Tasks 008/012 old-car storage,
   * flattened-hulk stack, scrap piles. Placed once, after the first frame; a missing (failed) model is skipped.
   * Same positions, materials and wear as when everything loaded up front. Returns the number of roots placed.
   */
  addDecor(extra: Templates): number {
    const d = this.desert;
    if (!d || this.decorAdded) return 0;
    this.decorAdded = true;
    Object.assign(this.t, extra);
    const has = (k: AssetKey) => !!this.t[k];
    const before = this.root.children.length;
    for (const [i, [key, x, z, rotY, scale = 1, laidFlat = false]] of DECOR.entries()) {
      if (!has(key)) continue;
      const o = this.place(key, new THREE.Vector3(x, 0, z), rotY);
      o.userData.src = `desert.ts DECOR[${i}]`;
      o.scale.setScalar(scale);
      if (laidFlat) {
        o.rotation.z = Math.PI / 2;
        settle(o, []); // rest the tipped piece on the ground
      }
      dryRecolor(o, this.dry);
      this.inertDecor(o);
    }
    this.composeYard(d, this.worn, has);
    return this.root.children.length - before;
  }

  /** Tasks 008/012: old-car storage, a stack of flattened hulks, scrap piles. Inert decor only. */
  private composeYard(d: DesertTextures, worn: Map<string, THREE.Material>, has: (k: AssetKey) => boolean) {
    /** Old car: worn (world-space rust, shared per source material); wheelless hulks drop onto the ground. */
    const hulk = (key: YardCarKey, x: number, z: number, rotY: number, wheels: boolean) => {
      const o = this.place(key, new THREE.Vector3(x, 0, z), rotY);
      if (!wheels) {
        const strip: THREE.Object3D[] = [];
        o.traverse((n) => /^wheel-(front|back)-(left|right)$/.test(n.name) && strip.push(n));
        strip.forEach((n) => n.removeFromParent());
      }
      // sun/dust film: one warm-muted clone per source material (Car Kit cars share the atlas material)
      o.traverse((n) => {
        const m = n as THREE.Mesh;
        if (!m.isMesh || Array.isArray(m.material)) return;
        const k = `dust|${m.material.uuid}`;
        let dm = worn.get(k) as THREE.MeshStandardMaterial | undefined;
        if (!dm) worn.set(k, (dm = (m.material as THREE.MeshStandardMaterial).clone()));
        dm.color.set(DUST);
        m.material = dm;
      });
      applyWear(o, d.rust, { amount: wheels ? 0.6 : 0.85, height: 1.4, scale: 0.7 }, worn);
      this.inertDecor(o);
      return o;
    };
    for (const [i, [key, x, z, rotY, wheels]] of STORED_CARS.entries()) {
      if (!has(key)) continue;
      const o = hulk(key, x, z, rotY, wheels);
      o.userData.src = `yard.ts STORED_CARS[${i}]`;
      settle(o, []);
    }
    const stack: THREE.Object3D[] = [];
    for (const [i, [key, rotY]] of BODY_STACK.bodies.entries()) {
      if (!has(key)) continue;
      const o = hulk(key, BODY_STACK.x, BODY_STACK.z, rotY, false);
      o.userData.src = `yard.ts BODY_STACK.bodies[${i}]`;
      o.scale.y = BODY_STACK.flatten;
      rest(o, stack); // task 015: real contact, not AABB tops
    }
    for (const [p, { at, pieces }] of SCRAP_PILES.entries()) {
      const under: THREE.Object3D[] = [];
      for (const [i, [key, dx, dz, rotY, laidFlat]] of pieces.entries()) {
        if (!has(key)) continue;
        const o = this.place(key, new THREE.Vector3(at[0] + dx, 0, at[1] + dz), rotY);
        o.userData.src = `yard.ts SCRAP_PILES[${p}].pieces[${i}]`;
        if (laidFlat) o.rotation.z = Math.PI / 2;
        rest(o, under); // task 015: real contact, not AABB tops
        inert(o);
        o.userData.decor = true;
      }
      this.decorCount++;
    }
  }

  /**
   * Dev/test: casts a camera ray through the centre of every decor object and reports what the first hit is.
   * Decor must never be hit (taps fall through to the yard / actionables behind it).
   */
  decorProbe() {
    if (!this.camera) return null;
    const ray = new THREE.Raycaster();
    const roots = this.root.children.filter((o) => o.userData.decor);
    let hitDecor = 0;
    for (const r of roots) {
      const c = new THREE.Box3().setFromObject(r).getCenter(new THREE.Vector3()).project(this.camera);
      ray.setFromCamera(new THREE.Vector2(c.x, c.y), this.camera);
      for (const h of ray.intersectObject(this.root, true)) {
        let o: THREE.Object3D | null = h.object;
        while (o && !o.userData.decor) o = o.parent;
        if (o) hitDecor++;
        break;
      }
    }
    return { probed: roots.length, hitDecor };
  }

  // ---------- state → scene ----------

  sync(s: GameState) {
    this.state = s;
    const c = s.car;
    if (!c) {
      if (this.car && this.car.anim?.kind !== 'crush') this.removeCar();
    } else {
      if (this.car && this.car.id !== c.id && this.car.anim?.kind !== 'crush') this.removeCar();
      if (!this.car) this.createCar(c.id, c.stage, c.wheelsRemoved);
      const v = this.car!;
      if (v.id === c.id) {
        const fresh = c.wheelsRemoved.filter((w) => !v.removed.has(w));
        fresh.forEach((w, i) => this.flyWheel(v, w, i * TIMING.autoWheelStagger));
        if (fresh.length) {
          // Pile shows inventory minus wheels still in the air; flights land on the next slots in order.
          const base = s.inventory.wheels - this.flights.length;
          this.flights.forEach((f, j) => (f.to = this.wheelSlot(base + j)));
        }
        if (c.stage === 'in_press' && v.at === 'intake' && !v.anim) v.anim = { kind: 'toPress', t: 0 };
        if (c.stage === 'crushing' && v.anim?.kind !== 'crush') {
          this.putAt(v, 'press');
          v.anim = { kind: 'crush', t: 0, bale: null };
        }
      }
    }
    this.syncPiles();
  }

  private createCar(id: string, stage: CarStage, removed: WheelId[]) {
    const model = this.tpl('car').root.clone(true);
    const root = new THREE.Group();
    root.name = id;
    root.rotation.y = Math.PI / 2; // car faces +Z in the pack → drive along +X
    root.add(model);
    root.userData.action = { kind: 'car' } satisfies Actionable;
    const wheels = new Map<WheelId, THREE.Object3D>();
    for (const w of WHEELS) wheels.set(w, model.getObjectByName(w)!);
    const body = model.getObjectByName('body') as THREE.Mesh;
    const v: CarVis = { id, root, body, condition: null, wheels, removed: new Set(removed), at: 'intake', lower: 0, anim: null };
    this.setCondition(v, this.desert ? conditionOf(id) : null);
    for (const w of removed) wheels.get(w)!.visible = false;
    v.lower = removed.length === WHEELS.length ? 1 : 0;
    this.root.add(root);
    this.car = v;
    if (stage === 'arriving') {
      v.anim = { kind: 'drive', t: 0 };
      root.position.copy(v3(LAYOUT.gate));
    } else this.putAt(v, stage === 'parked' ? 'intake' : 'press');
  }

  /** Swaps the body material (shared per condition); null = the template's own material (classic look). */
  private setCondition(v: CarVis, c: CarCondition | null) {
    v.condition = c;
    const src = this.tpl('car').root.getObjectByName('body') as THREE.Mesh;
    if (!c || !this.desert) {
      v.body.material = src.material;
      return;
    }
    let m = this.conditionMats.get(c);
    if (!m) {
      m = conditionMaterial(src.material as THREE.Material, this.desert.rust, c, this.bodyFrame);
      this.conditionMats.set(c, m);
      this.disposables.push(m);
    }
    v.body.material = m;
  }

  /** Condition of the car on screen (tests); `force` = dev-only preview for the comparison screenshot. */
  carCondition(force?: CarCondition) {
    if (this.car && force) this.setCondition(this.car, force);
    return this.car?.condition ?? null;
  }

  private putAt(v: CarVis, at: 'intake' | 'press') {
    v.at = at;
    if (at === 'intake') v.root.position.set(LAYOUT.intake[0], -this.body.minY * v.lower, LAYOUT.intake[2]);
    else v.root.position.set(LAYOUT.press[0], this.press.interior.bedTop - this.body.minY, LAYOUT.press[2]);
  }

  private removeCar() {
    if (!this.car) return;
    this.root.remove(this.car.root);
    this.car = null;
  }

  private flyWheel(v: CarVis, w: WheelId, delay: number) {
    v.removed.add(w);
    const node = v.wheels.get(w)!;
    this.root.updateMatrixWorld(true);
    const obj = this.wheelTemplate.clone(true);
    new THREE.Box3().setFromObject(node).getCenter(obj.position);
    node.getWorldQuaternion(obj.quaternion);
    node.visible = false;
    this.root.add(obj);
    this.flights.push({ obj, delay, t: 0, from: obj.position.clone(), fromQ: obj.quaternion.clone(), to: obj.position.clone() });
  }

  private wheelSlot(i: number) {
    const k = Math.min(i, MAX_PILE - 1);
    const col = Math.floor(k / 6), level = k % 6;
    const [px, , pz] = LAYOUT.pallet;
    return new THREE.Vector3(px + col * 1.0, (col ? 0 : this.palletTop) + this.wheelThickness * (level + 0.5), pz + col * 0.2);
  }

  private baleSlot(i: number) {
    const k = Math.min(i, MAX_PILE - 1);
    const [sx, , sz] = LAYOUT.skip;
    return new THREE.Vector3(sx - 1.275 + (k % 4) * 0.85, 0.32 + Math.floor(k / 4) * (BALE.y + 0.02) + BALE.y / 2, sz);
  }

  private syncPiles() {
    const wheels = Math.min(MAX_PILE, Math.max(0, this.state.inventory.wheels - this.flights.length));
    while (this.wheelPile.length > wheels) this.root.remove(this.wheelPile.pop()!);
    while (this.wheelPile.length < wheels) {
      const o = this.wheelTemplate.clone(true);
      o.position.copy(this.wheelSlot(this.wheelPile.length));
      o.quaternion.copy(FLAT);
      this.wheelPile.push(o);
      this.root.add(o);
    }
    const bales = Math.min(MAX_PILE, this.state.inventory.bales);
    while (this.balePile.length > bales) this.root.remove(this.balePile.pop()!);
    while (this.balePile.length < bales) {
      const m = this.newBale();
      m.position.copy(this.baleSlot(this.balePile.length));
      this.balePile.push(m);
    }
  }

  private newBale() {
    const m = new THREE.Mesh(this.baleGeo, this.baleMat);
    m.castShadow = m.receiveShadow = true;
    this.root.add(m);
    return m;
  }

  // ---------- per frame ----------

  update(dt: number) {
    this.time += dt;
    const v = this.car;
    if (v) this.animateCar(v, dt);
    this.updateFlights(dt);
    this.updateMarkers();
  }

  private animateCar(v: CarVis, dt: number) {
    const allOff = v.removed.size === WHEELS.length;
    if (v.at === 'intake' && !v.anim) {
      const target = allOff ? 1 : 0;
      v.lower += Math.sign(target - v.lower) * Math.min(Math.abs(target - v.lower), dt / 0.3);
      v.root.position.y = -this.body.minY * v.lower;
    }
    const a = v.anim;
    if (!a) return;
    a.t += dt;
    if (a.kind === 'drive') {
      const k = clamp01(a.t / TIMING.carDrive);
      v.root.position.lerpVectors(v3(LAYOUT.gate), v3(LAYOUT.intake), 1 - (1 - k) ** 3);
      for (const w of v.wheels.values()) w.rotation.x += dt * 14 * (1 - k);
      if (k >= 1) {
        v.anim = null;
        v.at = 'intake';
        this.dispatch({ type: 'carArrived', carId: v.id });
      }
    } else if (a.kind === 'toPress') {
      const k = clamp01(a.t / TIMING.toPress);
      const e = ease(k);
      const from = new THREE.Vector3(LAYOUT.intake[0], -this.body.minY, LAYOUT.intake[2]);
      const to = new THREE.Vector3(LAYOUT.press[0], this.press.interior.bedTop - this.body.minY, LAYOUT.press[2]);
      v.root.position.lerpVectors(from, to, e);
      v.root.position.y += Math.sin(Math.PI * k) * 0.6;
      if (k >= 1) {
        v.anim = null;
        this.putAt(v, 'press');
      }
    } else if (a.kind === 'crush') {
      const p = this.press;
      const bodyH = this.body.maxY - this.body.minY;
      const down = TIMING.plateDown, up = TIMING.plateUp;
      if (a.t < down) {
        const k = easeIn(a.t / down);
        p.setPlate(p.openBottom + (p.closedBottom - p.openBottom) * k);
        const sy = Math.min(1, (p.plateBottom - p.interior.bedTop) / bodyH);
        const spread = 1 + (1 - sy) * 0.08;
        v.root.scale.set(spread, sy, spread);
        v.root.position.y = p.interior.bedTop - this.body.minY * sy;
      } else {
        if (!a.bale) {
          v.root.visible = false;
          a.bale = this.newBale();
          a.bale.position.set(LAYOUT.press[0], p.interior.bedTop + BALE.y / 2, LAYOUT.press[2]);
        }
        const k = clamp01((a.t - down) / Math.max(up, TIMING.baleSlide));
        p.setPlate(p.closedBottom + (p.openBottom - p.closedBottom) * ease(clamp01((a.t - down) / up)));
        const slide = ease(clamp01((a.t - down) / TIMING.baleSlide));
        const from = new THREE.Vector3(LAYOUT.press[0], p.interior.bedTop + BALE.y / 2, LAYOUT.press[2]);
        a.bale.position.lerpVectors(from, this.baleSlot(this.state.inventory.bales), slide);
        a.bale.position.y += Math.sin(Math.PI * slide) * 1.2;
        if (k >= 1) {
          this.root.remove(a.bale);
          p.setPlate(p.openBottom);
          const id = v.id;
          this.car = null;
          this.root.remove(v.root);
          this.dispatch({ type: 'completeCrush', carId: id }); // store subscription re-syncs the piles
        }
      }
    }
  }

  private updateFlights(dt: number) {
    let landed = false;
    for (const f of this.flights) {
      if (f.delay > 0) {
        f.delay -= dt;
        continue;
      }
      f.t += dt;
      const k = clamp01(f.t / TIMING.wheelFlight);
      f.obj.position.lerpVectors(f.from, f.to, ease(k));
      f.obj.position.y += Math.sin(Math.PI * k) * 1.4;
      f.obj.quaternion.slerpQuaternions(f.fromQ, FLAT, ease(k));
      if (k >= 1) landed = true;
    }
    if (landed) {
      this.flights = this.flights.filter((f) => {
        if (f.t < TIMING.wheelFlight) return true;
        this.root.remove(f.obj);
        return false;
      });
      this.syncPiles();
    }
  }

  private updateMarkers() {
    const c = this.state.car;
    const v = this.car;
    const pulse = 1 + Math.sin(this.time * 5) * 0.08;
    const wheelsActive = !!(c && v && c.stage === 'parked' && v.id === c.id && !v.anim);
    if (v) v.root.updateMatrixWorld(true);
    for (const [w, hit] of this.hits) {
      const on = wheelsActive && !v!.removed.has(w);
      hit.visible = on;
      if (!on) continue;
      _box.setFromObject(v!.wheels.get(w)!).getCenter(hit.position);
      // ring sits just outside the tyre face (outward along the axle)
      const out = Math.sign(hit.position.z - v!.root.position.z) || 1;
      hit.getObjectByName('ring')!.position.z = out * (_box.max.z - _box.min.z) * 0.6;
      hit.scale.setScalar(pulse);
    }
    // Floating arrow over the next thing to do (in-game hint).
    let target: THREE.Vector3 | null = null;
    if (c && v && !v.anim && c.stage === 'parked' && v.removed.size === WHEELS.length) target = v.root.position.clone().setY(this.body.maxY + 1.1);
    else if (c?.stage === 'in_press' && v && !v.anim) target = v3(LAYOUT.press).setY(this.press.interior.bedTop + this.body.maxY + 1.4);
    else if (!c && this.state.inventory.wheels + this.state.inventory.bales > 0 && !this.flights.length)
      target = v3(LAYOUT.terminal).setY(2.4);
    this.arrow.visible = !!target;
    if (target) {
      this.arrow.position.copy(target).setY(target.y + Math.sin(this.time * 4) * 0.15);
      this.arrow.rotation.y += 0.03;
    }
  }

  /** Busy = a feedback animation is still running (actions that need the car wait for it). */
  get busy() {
    return !!this.car?.anim || this.flights.length > 0;
  }

  /** Screen position (CSS px, canvas-relative) of a named interactive point — used by tests. */
  screenOf(name: string, canvas: HTMLCanvasElement): [number, number] | null {
    if (!this.camera) return null;
    let p: THREE.Vector3 | null = null;
    const hit = this.hits.get(name as WheelId);
    if (hit) p = hit.visible ? hit.position.clone() : null;
    else if (name === 'press') p = v3(LAYOUT.press).setY(1.2);
    else if (name === 'terminal') p = v3(LAYOUT.terminal).setY(0.9);
    else if (name === 'car' && this.car) p = this.car.root.position.clone().setY(1.0);
    if (!p) return null;
    p.project(this.camera);
    const r = canvas.getBoundingClientRect();
    return [r.left + ((p.x + 1) / 2) * r.width, r.top + ((1 - p.y) / 2) * r.height];
  }

  /**
   * Task 013: screen-space tap targets of the removable wheels (only while the wheels are tappable). Radius = the
   * projected 3D hit sphere, at least `minR` CSS px; overlapping targets are resolved by `wheelAt` (nearest centre).
   */
  wheelTargets(canvas: HTMLCanvasElement, minR: number): WheelTarget[] {
    const cam = this.camera as THREE.OrthographicCamera | null;
    if (!cam) return [];
    const r = canvas.getBoundingClientRect();
    const out: WheelTarget[] = [];
    for (const [wheel, hit] of this.hits) {
      if (!hit.visible) continue;
      const p = hit.position.clone().project(cam);
      // ortho camera from R3F: frustum in CSS px, so 1 m = zoom px; sphere radius 0.75 m at pulse 1
      const sphere = cam.isOrthographicCamera ? 0.75 * cam.zoom : 0;
      out.push({ wheel, x: r.left + ((p.x + 1) / 2) * r.width, y: r.top + ((1 - p.y) / 2) * r.height, r: Math.max(minR, sphere) });
    }
    return out;
  }

  /** The tappable wheel whose target contains the point and whose centre is nearest — never two, never a neighbour by depth order. */
  wheelAt(x: number, y: number, canvas: HTMLCanvasElement, minR: number): WheelId | null {
    let best: WheelId | null = null;
    let bestD = Infinity;
    for (const t of this.wheelTargets(canvas, minR)) {
      const d = Math.hypot(t.x - x, t.y - y);
      if (d <= t.r && d < bestD) [best, bestD] = [t.wheel, d];
    }
    return best;
  }

  /** Screen rectangle (CSS px, client coords) of a zone's points — dev/test only. */
  zoneRect(zone: Zone, canvas: HTMLCanvasElement) {
    const pts = this.zones.get(zone);
    if (!pts || !this.camera) return null;
    const r = canvas.getBoundingClientRect();
    let l = Infinity, t = Infinity, rr = -Infinity, bt = -Infinity;
    for (const w of pts) {
      const p = w.clone().project(this.camera);
      const x = r.left + ((p.x + 1) / 2) * r.width, y = r.top + ((1 - p.y) / 2) * r.height;
      [l, t, rr, bt] = [Math.min(l, x), Math.min(t, y), Math.max(rr, x), Math.max(bt, y)];
    }
    return { left: l, top: t, right: rr, bottom: bt };
  }

  /** Measured fit of the car body in the press (metres). */
  pressFit() {
    const s = this.tpl('car').size; // normalized (x = width, z = length) before the 90° turn
    return {
      car: { length: s.z, width: s.x, height: this.body.maxY },
      interior: this.press.interior,
      openClearance: this.press.openBottom - this.press.interior.bedTop - (this.body.maxY - this.body.minY),
    };
  }

  /** Render statistics of the last frame (incl. shadow pass) + scene object counts — dev/test only. */
  renderStats() {
    let meshes = 0, instances = 0;
    this.root.traverse((o) => {
      if (!(o as THREE.Mesh).isMesh || !o.visible) return;
      meshes++;
      instances += (o as THREE.InstancedMesh).isInstancedMesh ? (o as THREE.InstancedMesh).count : 1;
    });
    const r = this.renderer?.info;
    return { meshes, instances, calls: r?.render.calls ?? null, triangles: r?.render.triangles ?? null, geometries: r?.memory.geometries ?? null, textures: r?.memory.textures ?? null, programs: r?.programs?.length ?? null };
  }

  dispose() {
    this.disposables.forEach((d) => d.dispose());
    for (const m of [...this.worn.values(), ...this.dry.values()]) m.dispose();
  }
}
