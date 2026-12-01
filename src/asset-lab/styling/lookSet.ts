import * as THREE from 'three';
import { chooseRecipe, createStyledMaterial, type RecipeName } from './materialLibrary';

export type Look = 'original' | 'styled';

export interface MaterialSnapshot {
  color: string | null;
  metalness: number | null;
  roughness: number | null;
}

export interface MaterialSlot {
  /** uuid of the original material — stable key for edits. */
  id: string;
  name: string;
  original: THREE.Material;
  styled: THREE.MeshStandardMaterial;
  recipe: RecipeName;
  /** File name of the texture atlas, if the material uses one. */
  atlas: string | null;
  meshCount: number;
  snapOriginal: MaterialSnapshot;
  snapStyled: MaterialSnapshot;
}

export function snapshotMaterial(m: THREE.Material): MaterialSnapshot {
  const any = m as THREE.Material & Partial<THREE.MeshStandardMaterial>;
  return {
    color: any.color ? '#' + any.color.getHexString() : null,
    metalness: typeof any.metalness === 'number' ? any.metalness : null,
    roughness: typeof any.roughness === 'number' ? any.roughness : null,
  };
}

function textureName(t: THREE.Texture | null | undefined): string | null {
  if (!t) return null;
  const src = (t.image as { src?: string } | undefined)?.src;
  return src ? decodeURIComponent(src.split('/').pop() ?? '') : t.name || 'embedded';
}

/**
 * Pairs every original material with a styled clone and swaps them on meshes.
 * Works across several roots (Yard scene clones share materials with their template).
 */
export class LookSet {
  readonly slots = new Map<string, MaterialSlot>();
  private bindings: { mesh: THREE.Mesh; originals: THREE.Material | THREE.Material[] }[] = [];
  /**
   * Own shadow depth material. three's shared depth material copies `material.map` every frame but
   * never recompiles when maps disappear, so it would keep (and re-upload) a disposed texture of the
   * previous model. Owning it per LookSet lets us dispose it together with the model.
   */
  private depth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });

  add(root: THREE.Object3D, libraryId: string) {
    root.traverse((o) => {
      const mesh = o as THREE.Mesh;
      if (!mesh.isMesh) return;
      this.bindings.push({ mesh, originals: mesh.material });
      mesh.customDepthMaterial = this.depth;
      for (const m of Array.isArray(mesh.material) ? mesh.material : [mesh.material]) {
        const existing = this.slots.get(m.uuid);
        if (existing) {
          existing.meshCount++;
          continue;
        }
        const recipe = chooseRecipe(m, libraryId);
        const styled = createStyledMaterial(m, recipe);
        this.slots.set(m.uuid, {
          id: m.uuid,
          name: m.name,
          original: m,
          styled,
          recipe,
          atlas: textureName((m as THREE.MeshStandardMaterial).map),
          meshCount: 1,
          snapOriginal: snapshotMaterial(m),
          snapStyled: snapshotMaterial(styled),
        });
      }
    });
  }

  active(slot: MaterialSlot, look: Look): THREE.Material {
    return look === 'styled' ? slot.styled : slot.original;
  }

  apply(look: Look) {
    const pick = (m: THREE.Material) => {
      const s = this.slots.get(m.uuid);
      return s ? this.active(s, look) : m;
    };
    for (const b of this.bindings) {
      b.mesh.material = Array.isArray(b.originals) ? b.originals.map(pick) : pick(b.originals);
    }
  }

  /** Frees geometries, both material sets and their textures. */
  dispose() {
    const geometries = new Set<THREE.BufferGeometry>();
    const textures = new Set<THREE.Texture>();
    for (const b of this.bindings) geometries.add(b.mesh.geometry);
    for (const s of this.slots.values()) {
      for (const m of [s.original, s.styled]) {
        for (const v of Object.values(m)) if ((v as THREE.Texture)?.isTexture) textures.add(v as THREE.Texture);
        m.dispose();
      }
    }
    geometries.forEach((g) => g.dispose());
    this.depth.map = null;
    this.depth.dispose();
    textures.forEach((t) => {
      (t.source.data as ImageBitmap | undefined)?.close?.();
      t.dispose();
    });
    this.bindings = [];
    this.slots.clear();
  }
}
