import * as THREE from 'three';
import { assetUrl } from '../../assets/assetUrl';
import { normalize, type Vec3 } from '../../assets/scale';
import { loadModel } from '../../asset-lab/viewer/loadModel';
import { findAtlas, loadAtlas } from '../../asset-lab/viewer/atlas';
import { LookSet } from '../../asset-lab/styling/lookSet';
import type { ModelFormat } from '../../asset-lab/manifest';
import list from '../gameAssets.json';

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

/** Normalized model (1 u = 1 m, bottom-centre at origin) with styled materials applied. Clone to place. */
export interface Template {
  root: THREE.Group;
  size: THREE.Vector3;
}

/**
 * Loads only the prototype's models (not the library), with the same scale metadata, derived atlases
 * and styled material recipes as the Asset Lab. Clones share geometry/materials with the template.
 */
export async function loadGameAssets(looks: LookSet): Promise<Record<AssetKey, Template>> {
  const out = {} as Record<AssetKey, Template>;
  await Promise.all(
    GAME_ASSETS.map(async (e) => {
      const { object } = await loadModel(assetUrl(e.path), e.format);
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
      const derived = e.atlas && packAtlas ? await loadAtlas(e.atlas, packAtlas) : null;
      looks.add(root, e.library, derived);
      out[e.key] = { root, size: new THREE.Vector3(...n.normalizedSize) };
    }),
  );
  looks.apply('styled');
  return out;
}
