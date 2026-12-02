import * as THREE from 'three';
import { assetUrl } from '../../assets/assetUrl';
import { normalize, type Vec3 } from '../../assets/scale';
import { loadModel } from '../../asset-lab/viewer/loadModel';
import { findAtlas, loadAtlas } from '../../asset-lab/viewer/atlas';
import { LookSet } from '../../asset-lab/styling/lookSet';
import type { ModelFormat } from '../../asset-lab/manifest';
import list from '../gameAssets.json';
import { CRITICAL_CLASSIC, CRITICAL_DESERT } from '../criticalAssets';

export type AssetKey =
  | 'car' | 'terminal' | 'pallet' | 'skip' | 'fence'
  // desert decor (Task 006, visual only)
  | 'stoneLargeD' | 'stoneLargeB' | 'stoneSmallH' | 'stoneSmallG' | 'grass' | 'tire' | 'bumper' | 'door'
  // yard composition (Tasks 008/012, visual only)
  | 'carSuv' | 'carVan' | 'carHatch' | 'carLux' | 'carTruck' | 'plate' | 'drivetrain' | 'garage';
interface Entry {
  key: AssetKey;
  id: string;
  library: string;
  format: ModelFormat;
  path: string;
  atlas: string | null;
}
export const GAME_ASSETS = list as Entry[];

/** Task 014: critical tier (see criticalAssets.ts). */
export function criticalKeys(desert: boolean): AssetKey[] {
  return [...(desert ? CRITICAL_DESERT : CRITICAL_CLASSIC)];
}
/** Decor models (desert look only; the classic look loads none). */
export function decorKeys(desert: boolean): AssetKey[] {
  const crit = new Set(criticalKeys(desert));
  return desert ? GAME_ASSETS.map((e) => e.key).filter((k) => !crit.has(k)) : [];
}

/** Normalized model (1 u = 1 m, bottom-centre at origin) with styled materials applied. Clone to place. */
export interface Template {
  root: THREE.Group;
  size: THREE.Vector3;
}
export type Templates = Partial<Record<AssetKey, Template>>;

/**
 * Loads the prototype's models (not the library) with the same scale metadata, derived atlases and styled
 * material recipes as the Asset Lab. Clones share geometry/materials with the template.
 * Task 014: one instance per page mount shares images between models — each pack atlas PNG referenced by the
 * GLBs is fetched once and all its textures share one `Source` (one GPU upload); each derived atlas is one
 * texture. Sampling settings still come from each GLB (GLTFLoader sets them on its own texture clone).
 */
export class GameAssetLoader {
  private images = new Map<string, Promise<THREE.Texture>>();
  private atlases = new Map<string, Promise<THREE.Texture>>();
  private manager = new THREE.LoadingManager();
  private looks: LookSet[] = [];

  constructor() {
    const images = this.images;
    const shared = {
      load(url: string, onLoad: (t: THREE.Texture) => void, _p: unknown, onError: (e: unknown) => void) {
        let p = images.get(url);
        if (!p) images.set(url, (p = new THREE.TextureLoader().loadAsync(url)));
        p.then((t) => onLoad(t.clone()), onError);
      },
    };
    this.manager.addHandler(/\.(png|jpe?g)$/i, shared as unknown as THREE.Loader);
  }

  /**
   * Loads `keys` with at most `concurrency` models in flight. `strict` = any failure rejects (critical tier);
   * otherwise failed keys are reported and skipped (decor never blocks the game).
   */
  async load(keys: AssetKey[], { concurrency = keys.length, strict = true } = {}): Promise<{ templates: Templates; failed: AssetKey[] }> {
    const looks = new LookSet();
    this.looks.push(looks);
    const templates: Templates = {};
    const failed: AssetKey[] = [];
    const queue = GAME_ASSETS.filter((e) => keys.includes(e.key));
    const worker = async () => {
      for (let e = queue.shift(); e; e = queue.shift()) {
        try {
          templates[e.key] = await this.one(e, looks);
        } catch (err) {
          if (strict) throw err;
          failed.push(e.key);
        }
      }
    };
    await Promise.all(Array.from({ length: Math.max(1, Math.min(concurrency, queue.length)) }, worker));
    looks.apply('styled');
    return { templates, failed };
  }

  private async one(e: Entry, looks: LookSet): Promise<Template> {
    const { object } = await loadModel(assetUrl(e.path), e.format, this.manager);
    const box = new THREE.Box3().setFromObject(object);
    const n = normalize(e.id, e.library, {
      size: box.getSize(new THREE.Vector3()).toArray() as Vec3,
      min: box.min.toArray() as Vec3,
      center: box.getCenter(new THREE.Vector3()).toArray() as Vec3,
    });
    const inner = new THREE.Group();
    inner.scale.setScalar(n.scale);
    inner.add(object);
    const rotated = new THREE.Group();
    rotated.rotation.y = THREE.MathUtils.degToRad(n.rotationY);
    rotated.add(inner);
    rotated.position.set(...n.offset);
    const root = new THREE.Group();
    root.name = e.key;
    root.add(rotated);
    root.traverse((o) => {
      if ((o as THREE.Mesh).isMesh) o.castShadow = o.receiveShadow = true;
    });
    const packAtlas = findAtlas(object);
    let derived: THREE.Texture | null = null;
    if (e.atlas && packAtlas) {
      let p = this.atlases.get(e.atlas);
      if (!p) this.atlases.set(e.atlas, (p = loadAtlas(e.atlas, packAtlas)));
      derived = await p;
    }
    looks.add(root, e.library, derived);
    return { root, size: new THREE.Vector3(...n.normalizedSize) };
  }

  /** Idempotent; call again after an in-flight `load` settles to free what it added. */
  dispose() {
    this.looks.forEach((l) => l.dispose());
  }
}
