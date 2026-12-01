import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { FBXLoader } from 'three/examples/jsm/loaders/FBXLoader.js';
import { OBJLoader } from 'three/examples/jsm/loaders/OBJLoader.js';
import { MTLLoader } from 'three/examples/jsm/loaders/MTLLoader.js';
import type { ModelFormat } from '../manifest';
import type { MaterialSnapshot } from '../store';

export interface LoadedObject {
  object: THREE.Object3D;
  clips: THREE.AnimationClip[];
}

/**
 * Loads one model on demand. No global caching (THREE.Cache stays off),
 * so each model owns its GPU resources until disposeObject() is called.
 */
export async function loadModel(url: string, format: ModelFormat): Promise<LoadedObject> {
  const manager = new THREE.LoadingManager();

  switch (format) {
    case 'glb':
    case 'gltf': {
      const gltf = await new GLTFLoader(manager).loadAsync(url);
      return { object: gltf.scene, clips: gltf.animations };
    }
    case 'fbx': {
      const object = await new FBXLoader(manager).loadAsync(url);
      return { object, clips: object.animations };
    }
    case 'obj': {
      const mtlUrl = url.replace(/\.obj$/i, '.mtl');
      const loader = new OBJLoader(manager);
      try {
        const mtl = await new MTLLoader(manager).loadAsync(mtlUrl);
        mtl.preload();
        loader.setMaterials(mtl);
      } catch {
        /* no .mtl: fall back to default material */
      }
      return { object: await loader.loadAsync(url), clips: [] };
    }
  }
}

export function collectMaterials(root: THREE.Object3D): THREE.Material[] {
  const set = new Set<THREE.Material>();
  root.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh) return;
    (Array.isArray(mesh.material) ? mesh.material : [mesh.material]).forEach((m) => set.add(m));
  });
  return [...set];
}

export function snapshotMaterial(m: THREE.Material): MaterialSnapshot {
  const any = m as THREE.Material & Partial<THREE.MeshStandardMaterial>;
  return {
    color: any.color ? '#' + any.color.getHexString() : null,
    metalness: typeof any.metalness === 'number' ? any.metalness : null,
    roughness: typeof any.roughness === 'number' ? any.roughness : null,
  };
}

/** Frees geometries, materials and textures owned by this object. */
export function disposeObject(root: THREE.Object3D) {
  const textures = new Set<THREE.Texture>();
  root.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh) return;
    mesh.geometry?.dispose();
    for (const m of Array.isArray(mesh.material) ? mesh.material : [mesh.material]) {
      for (const v of Object.values(m)) if ((v as THREE.Texture)?.isTexture) textures.add(v as THREE.Texture);
      m.dispose();
    }
  });
  textures.forEach((t) => {
    (t.source.data as ImageBitmap | undefined)?.close?.();
    t.dispose();
  });
}

export function geometryStats(root: THREE.Object3D) {
  let meshes = 0;
  let triangles = 0;
  let vertices = 0;
  root.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh) return;
    meshes++;
    const g = mesh.geometry;
    const pos = g.attributes.position?.count ?? 0;
    vertices += pos;
    triangles += Math.floor((g.index ? g.index.count : pos) / 3);
  });
  return { meshes, triangles, vertices };
}
