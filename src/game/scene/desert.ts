import * as THREE from 'three';
import { assetUrl } from '../../assets/assetUrl';
import derived from '../../../derived-assets/textures.json';

/**
 * Desert junkyard dressing (Task 006, visual only — no gameplay, nothing persisted, nothing clickable).
 * Ground: Poly Haven `red_sand` (derived 512², CC0) tinted warm at runtime + a deterministic large-scale
 * vertex-colour variation so the tile repeat is less visible. Decor: a few Kenney Nature Kit stones / dry grass
 * tufts and Kenney Car Kit debris, recoloured by material only (no new textures).
 */
export interface DesertTextures {
  sand: THREE.Texture;
  sandNormal: THREE.Texture;
  rust: THREE.Texture;
}

const file = (suffix: string) => {
  const t = derived.textures.find((x) => x.file.endsWith(suffix));
  if (!t) throw new Error(`derived texture ${suffix} missing`);
  return t.file;
};

export async function loadDesertTextures(): Promise<DesertTextures> {
  const loader = new THREE.TextureLoader();
  const load = async (suffix: string, srgb: boolean) => {
    const t = await loader.loadAsync(assetUrl(file(suffix)));
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    t.anisotropy = 4;
    return t;
  };
  const [sand, sandNormal, rust] = await Promise.all([
    load('red_sand_diff_512.jpg', true),
    load('red_sand_nor_gl_512.jpg', false),
    load('rusty_metal_02_diff_512.jpg', true),
  ]);
  return { sand, sandNormal, rust };
}

/** Deterministic value noise in [0,1] (no Math.random: same yard every load). */
function hash(x: number, z: number) {
  const s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453;
  return s - Math.floor(s);
}
function noise(x: number, z: number) {
  const xi = Math.floor(x), zi = Math.floor(z);
  const fx = x - xi, fz = z - zi;
  const u = fx * fx * (3 - 2 * fx), v = fz * fz * (3 - 2 * fz);
  const a = hash(xi, zi), b = hash(xi + 1, zi), c = hash(xi, zi + 1), d = hash(xi + 1, zi + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

/** Sand tile size, metres (the photo covers ~3 m; larger = calmer, more stylized). */
const SAND_TILE = 6;
/** Linear multiplier that lifts the brown photo (avg ≈ sRGB #8c6149) to a warm sand (≈ #e8a87c) under ACES. */
const SAND_TINT = new THREE.Color().setRGB(2.55, 2.75, 2.6);

export function sandMaterial(tex: DesertTextures, size: number, tint = SAND_TINT, normal = 0.8, vertexColors = false) {
  const map = tex.sand.clone();
  map.repeat.set(size / SAND_TILE, size / SAND_TILE);
  const nrm = tex.sandNormal.clone();
  nrm.repeat.copy(map.repeat);
  return new THREE.MeshStandardMaterial({
    map,
    normalMap: nrm,
    normalScale: new THREE.Vector2(normal, normal),
    color: tint,
    roughness: 0.97,
    metalness: 0,
    vertexColors,
  });
}

/** Square subdivided ground plane with soft deterministic light/dark patches (vertex colours). */
export function sandGround(tex: DesertTextures, size: number, seg: number) {
  const geo = new THREE.PlaneGeometry(size, size, seg, seg).rotateX(-Math.PI / 2);
  const pos = geo.attributes.position;
  const col = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i);
    const n = 0.6 * noise(x / 9 + 3.1, z / 9 - 1.7) + 0.4 * noise(x / 3.5 - 5.2, z / 3.5 + 8.4);
    const k = 0.9 + 0.18 * n; // ±9 %
    col.set([k, k * (0.985 + 0.03 * n), k * (0.97 + 0.05 * n)], i * 3);
  }
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const mat = sandMaterial(tex, size, SAND_TINT, 0.8, true);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.receiveShadow = true;
  mesh.raycast = () => {};
  return { mesh, geo, mat };
}

/** Dry desert palette for Nature Kit named-colour materials (by material name; others unchanged). */
const DRY: Record<string, { color: string; roughness: number }> = {
  stone: { color: '#d89a7c', roughness: 0.95 },
  _defaultMat: { color: '#c98a6d', roughness: 0.95 },
  grass: { color: '#c9a25e', roughness: 0.95 },
};

export function dryRecolor(root: THREE.Object3D, cache: Map<string, THREE.Material>) {
  root.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh) return;
    const swap = (m: THREE.Material) => {
      const d = DRY[m.name];
      if (!d) return m;
      let r = cache.get(m.name);
      if (!r) cache.set(m.name, (r = new THREE.MeshStandardMaterial({ name: `${m.name} (dry)`, color: d.color, roughness: d.roughness, metalness: 0 })));
      return r;
    };
    mesh.material = Array.isArray(mesh.material) ? mesh.material.map(swap) : swap(mesh.material);
  });
}

/** Decor never takes input: taps fall through to whatever is behind it. */
export function inert(root: THREE.Object3D) {
  root.traverse((o) => {
    if ((o as THREE.Mesh).isMesh) {
      o.raycast = () => {};
      o.castShadow = true;
      o.receiveShadow = true;
    }
  });
}

type DecorKey = 'stoneLargeD' | 'stoneLargeB' | 'stoneSmallH' | 'stoneSmallG' | 'grass' | 'tire' | 'bumper' | 'door';

/**
 * Hand-placed decor (x, z, rotY, scale), kept outside every interaction zone: behind the fence (z < −3.6),
 * left of the pad beside the road, right of the terminal and along the front edge (z > 7).
 */
export const DECOR: [DecorKey, number, number, number, number?][] = [
  // behind the fence
  ['stoneLargeD', -8.2, -6.6, 0.5, 0.75],
  ['stoneSmallH', -6.4, -5.3, 1.2],
  ['grass', -5.2, -4.4, 0],
  ['door', 4.8, -4.3, 0.35],
  ['stoneLargeB', 8.6, -6.2, 2.1, 0.8],
  ['grass', 10.4, -4.5, 1.1],
  ['stoneSmallG', 1.2, -6.8, 0.2],
  // left, by the access road
  ['stoneLargeB', -13.6, 4.6, 0.9],
  ['stoneSmallG', -12.6, -3.4, 2.4],
  ['grass', -12.2, 3.0, 0.4],
  ['grass', -14.4, -2.6, 2.0, 1.2],
  ['tire', -12.4, 6.4, 1.9],
  // right of the terminal
  ['stoneLargeD', 15.2, 1.2, 2.6, 0.85],
  ['stoneSmallH', 13.8, -2.2, 0.8],
  ['grass', 13.4, 4.6, 1.5],
  // front edge
  ['tire', -8.8, 7.7, 0.3],
  ['grass', -4.2, 7.4, 0.9, 1.3],
  ['stoneSmallG', 0.6, 7.9, 2.0],
  ['bumper', 6.8, 7.6, -0.4],
  ['stoneSmallH', 11.6, 7.4, 0.3],
  ['grass', 9.4, 7.3, 2.2],
];

/** Loose tyre stacks behind the fence (car-kit wheel, already loaded for the car): [x, z, count]. */
export const TYRE_STACKS: [number, number, number][] = [
  [-2.6, -4.7, 3],
  [-1.5, -5.2, 2],
  [-2.1, -5.9, 1],
];
