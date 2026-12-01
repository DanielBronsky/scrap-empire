import * as THREE from 'three';
import { assetUrl } from '../../assets/assetUrl';

/** Copies sampling/transform settings so an alternative atlas maps exactly like the original. */
export function matchTexture(tex: THREE.Texture, like: THREE.Texture) {
  tex.flipY = like.flipY;
  tex.colorSpace = like.colorSpace;
  tex.wrapS = like.wrapS;
  tex.wrapT = like.wrapT;
  tex.magFilter = like.magFilter;
  tex.minFilter = like.minFilter;
  tex.generateMipmaps = like.generateMipmaps;
  tex.anisotropy = like.anisotropy;
  tex.channel = like.channel;
  tex.offset.copy(like.offset);
  tex.repeat.copy(like.repeat);
  tex.rotation = like.rotation;
  tex.center.copy(like.center);
  tex.needsUpdate = true;
}

/** Loads a project-relative atlas PNG configured like `like` (same UV mapping, filtering, color space). */
export async function loadAtlas(path: string, like: THREE.Texture): Promise<THREE.Texture> {
  const tex = await new THREE.TextureLoader().loadAsync(assetUrl(path));
  tex.name = path.split('/').pop() ?? path;
  matchTexture(tex, like);
  return tex;
}

/** First texture map found on the object's materials (the pack atlas), if any. */
export function findAtlas(root: THREE.Object3D): THREE.Texture | null {
  let found: THREE.Texture | null = null;
  root.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (found || !mesh.isMesh) return;
    for (const m of Array.isArray(mesh.material) ? mesh.material : [mesh.material]) {
      const map = (m as THREE.MeshStandardMaterial).map;
      if (map) {
        found = map;
        return;
      }
    }
  });
  return found;
}
