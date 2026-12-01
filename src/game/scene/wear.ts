import * as THREE from 'three';

/**
 * Local wear on metal (Task 006): a cheap MeshStandardMaterial patch, no post-processing.
 * The Poly Haven `rusty_metal_02` colour map (derived 512², CC0) is projected in world space (box/triplanar
 * pick by the dominant normal axis), so it works on primitives and on models without suitable UVs.
 * Deterministic mask: only the texture's own rust spots (red − blue) are blended in, stronger near the ground
 * (rust/dust creeps up); paint stays elsewhere. The source material is never modified — a clone is returned.
 */
export interface WearOptions {
  /** 0..1 overall strength. */
  amount: number;
  /** Texture repeats per metre (rust_metal_02 is a 1 m sheet; < 1 = bigger stylized spots). */
  scale?: number;
  /** Height (m, world) below which rust/dust is strongest. */
  height?: number;
}

export function wornMaterial(src: THREE.Material, rust: THREE.Texture, o: WearOptions): THREE.Material {
  if (!(src as THREE.MeshStandardMaterial).isMeshStandardMaterial) return src;
  const m = (src as THREE.MeshStandardMaterial).clone();
  m.name = `${src.name} (wear)`;
  const params = new THREE.Vector3(o.amount, o.scale ?? 0.55, o.height ?? 1.2);
  m.customProgramCacheKey = () => 'scrap-wear-v1';
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uRust = { value: rust };
    sh.uniforms.uWear = { value: params };
    sh.vertexShader = 'varying vec3 vWearPos;\nvarying vec3 vWearN;\n' + sh.vertexShader.replace(
      '#include <project_vertex>',
      `#include <project_vertex>
      vWearPos = (modelMatrix * vec4(transformed, 1.0)).xyz;
      vWearN = mat3(modelMatrix) * objectNormal;`,
    );
    sh.fragmentShader =
      'uniform sampler2D uRust;\nuniform vec3 uWear;\nvarying vec3 vWearPos;\nvarying vec3 vWearN;\n' +
      sh.fragmentShader
        .replace(
          '#include <color_fragment>',
          `#include <color_fragment>
          vec3 wn = abs(normalize(vWearN));
          vec3 wp = vWearPos * uWear.y;
          vec2 wuv = wn.y > max(wn.x, wn.z) ? wp.xz : (wn.x > wn.z ? wp.zy : wp.xy);
          vec3 rs = texture2D(uRust, wuv).rgb;
          float low = 1.0 - smoothstep(0.0, uWear.z, vWearPos.y);
          float spots = smoothstep(0.07, 0.26, rs.r - rs.b);
          float wearM = clamp(spots * uWear.x * (0.35 + 0.65 * low), 0.0, 1.0);
          diffuseColor.rgb = mix(diffuseColor.rgb, rs * vec3(0.95, 0.8, 0.7), wearM);
          diffuseColor.rgb *= 1.0 - 0.15 * low * uWear.x;`,
        )
        .replace(
          '#include <metalnessmap_fragment>',
          `#include <metalnessmap_fragment>
          roughnessFactor = mix(roughnessFactor, 0.9, wearM);
          metalnessFactor = mix(metalnessFactor, 0.15, wearM);`,
        );
  };
  return m;
}

/** Replaces the materials under `root` by worn clones (shared through `cache`, so clones of a template reuse them). */
export function applyWear(root: THREE.Object3D, rust: THREE.Texture, o: WearOptions, cache: Map<string, THREE.Material>) {
  const key = `${o.amount}|${o.scale}|${o.height}`;
  const swap = (m: THREE.Material) => {
    const k = `${m.uuid}|${key}`;
    let w = cache.get(k);
    if (!w) cache.set(k, (w = wornMaterial(m, rust, o)));
    return w;
  };
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh) return;
    mesh.material = Array.isArray(mesh.material) ? mesh.material.map(swap) : swap(mesh.material);
  });
}
