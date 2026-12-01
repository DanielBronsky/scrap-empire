import * as THREE from 'three';
import { assetUrl, manifest, modelById } from './manifest';
import { textureName } from './styling/lookSet';
import { useLab } from './store';
import { disposeObject, loadModel } from './viewer/loadModel';

/**
 * Dev-only hooks for scripts/verify-lab.mjs and scripts/measure-assets.mjs (headless Chrome).
 * Not included in production builds (guarded by import.meta.env.DEV at the call site).
 */
interface ThreeRefs {
  gl: THREE.WebGLRenderer;
  scene: THREE.Scene;
  camera: THREE.Camera;
  controls: { target: THREE.Vector3 } | null;
}

let three: ThreeRefs | null = null;

const r3 = (v: number) => Math.round(v * 1000) / 1000;

export function setDevThree(refs: ThreeRefs | null) {
  three = refs;
}

/** Original bounding box of a model, in source units, as loaded (no transforms applied by us). */
async function measure(ids: string[]) {
  const out: Record<string, { size: number[]; min: number[]; center: number[] } | { error: string }> = {};
  for (const id of ids) {
    const m = modelById.get(id);
    if (!m) {
      out[id] = { error: 'unknown model' };
      continue;
    }
    try {
      const { object } = await loadModel(assetUrl(m.path), m.preferredFormat);
      const box = new THREE.Box3().setFromObject(object);
      out[id] = {
        size: box.getSize(new THREE.Vector3()).toArray().map(r3),
        min: box.min.toArray().map(r3),
        center: box.getCenter(new THREE.Vector3()).toArray().map(r3),
      };
      disposeObject(object);
    } catch (e) {
      out[id] = { error: e instanceof Error ? e.message : String(e) };
    }
  }
  return out;
}

export function installDevHooks() {
  (window as unknown as { __lab: unknown }).__lab = {
    store: useLab,
    state: () => {
      const s = useLab.getState();
      return {
        mode: s.mode,
        selectedId: s.selectedId,
        loading: s.loading,
        error: s.error,
        cameraMode: s.cameraMode,
        view: s.view,
        yardStats: s.yardStats,
        normalized: s.normalized,
        paletteVariant: s.paletteVariant,
        loaded: s.loaded && {
          modelId: s.loaded.modelId,
          size: s.loaded.size,
          normalizedSize: s.loaded.normalizedSize,
          scale: s.loaded.normalization.scale,
          rule: s.loaded.normalization.rule,
          animations: s.loaded.animations,
          meshes: s.loaded.meshes,
          slots: s.loaded.slots.map((x) => ({
            name: x.name,
            originalMap: textureName((x.original as THREE.MeshStandardMaterial).map),
            styledMap: textureName(x.styled.map),
          })),
        },
      };
    },
    manifest: () => ({ libraries: manifest.libraries.length, models: manifest.models.length }),
    /** Material/map in use per mesh of the yard (verifies that the styled look uses derived atlases). */
    yardMaps: () => {
      const yard = three?.scene.getObjectByName('yard');
      if (!yard) return null;
      const maps = new Set<string>();
      yard.traverse((o) => {
        const mesh = o as THREE.Mesh;
        if (!mesh.isMesh) return;
        for (const m of Array.isArray(mesh.material) ? mesh.material : [mesh.material]) {
          const n = textureName((m as THREE.MeshStandardMaterial).map);
          if (n) maps.add(n);
        }
      });
      return [...maps].sort();
    },
    memory: () => (three ? { ...three.gl.info.memory, programs: three.gl.info.programs?.length ?? 0 } : null),
    camera: () => {
      if (!three) return null;
      const c = three.camera as THREE.OrthographicCamera;
      return {
        type: c.type,
        position: c.position.toArray().map(r3),
        zoom: r3(c.zoom),
        target: three.controls?.target.toArray().map(r3) ?? null,
        width: three.gl.domElement.clientWidth,
        height: three.gl.domElement.clientHeight,
      };
    },
    /** Fraction of the yard's important-object bounding boxes that lies inside the camera frustum. */
    framing: (names: string[]) => {
      if (!three) return null;
      const cam = three.camera;
      cam.updateMatrixWorld();
      const frustum = new THREE.Frustum().setFromProjectionMatrix(
        new THREE.Matrix4().multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse),
      );
      const result: Record<string, boolean> = {};
      for (const name of names) {
        const o = three.scene.getObjectByName(name);
        if (!o) {
          result[name] = false;
          continue;
        }
        const box = new THREE.Box3().setFromObject(o);
        // All 8 corners must be inside the view (not just intersecting).
        const corners = [0, 1, 2, 3, 4, 5, 6, 7].map(
          (i) => new THREE.Vector3(i & 1 ? box.max.x : box.min.x, i & 2 ? box.max.y : box.min.y, i & 4 ? box.max.z : box.min.z),
        );
        result[name] = corners.every((p) => frustum.containsPoint(p));
      }
      return result;
    },
    measure,
  };
}
