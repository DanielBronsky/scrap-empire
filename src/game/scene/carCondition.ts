import * as THREE from 'three';

/**
 * Visual condition of the whole car (Task 007): faded / dirty / rusty. Purely visual — derived from the
 * persisted car id, so the same car looks the same after reload; nothing new is saved, no gameplay effect.
 *
 * Only the `body` mesh gets a condition material (one shared clone per condition, built once). Wheels keep
 * the original material (loose wheels / tyre stacks reuse them). The mask is exact per atlas cell of the
 * Kenney Car Kit colormap (grid 16×4, see derived-assets/RECOLOR_REPORT.md): paint r1c13 and metal trim
 * r2c7/r2c13 take wear, dark trim r2c5 only dust; glass r3c1, headlights r3c3 and tail lights r3c5 stay clean.
 * Patterns come from the already shipped Poly Haven `rusty_metal_02` colour map (CC0), projected in the
 * body's object space (box pick by the dominant normal) so they stick to the car while it moves, lowers and
 * is squashed in the press.
 */
export const CONDITIONS = ['faded', 'dirty', 'rusty'] as const;
export type CarCondition = (typeof CONDITIONS)[number];

/** FNV-1a over the car id → stable condition (no Math.random). */
export function conditionOf(carId: string): CarCondition {
  let h = 0x811c9dc5;
  for (let i = 0; i < carId.length; i++) h = Math.imul(h ^ carId.charCodeAt(i), 0x01000193);
  return CONDITIONS[(h >>> 0) % CONDITIONS.length];
}

/** x = sun fade, y = dust/dirt, z = rust, w = pattern offset. */
const PARAMS: Record<CarCondition, [number, number, number, number]> = {
  faded: [1.0, 0.2, 0.0, 0.11],
  dirty: [0.25, 1.0, 0.0, 0.53],
  rusty: [0.35, 0.3, 1.0, 0.29],
};

export interface BodyFrame {
  /** Metres per object unit of the body mesh. */
  scale: number;
  /** Object-space Y range of the body geometry. */
  minY: number;
  maxY: number;
}

export function conditionMaterial(src: THREE.Material, rust: THREE.Texture, c: CarCondition, f: BodyFrame): THREE.Material {
  const s = src as THREE.MeshStandardMaterial;
  if (!s.isMeshStandardMaterial || !s.map) return src;
  const m = s.clone();
  m.name = `${src.name} (${c})`;
  const flipY = s.map.flipY;
  m.customProgramCacheKey = () => 'scrap-car-condition-v1';
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uRust = { value: rust };
    sh.uniforms.uCond = { value: new THREE.Vector4(...PARAMS[c]) };
    sh.uniforms.uFrame = { value: new THREE.Vector3(f.scale, f.minY, f.maxY) };
    sh.vertexShader = 'varying vec3 vCarPos;\nvarying vec3 vCarN;\n' + sh.vertexShader.replace(
      '#include <project_vertex>',
      `#include <project_vertex>
      vCarPos = transformed;
      vCarN = objectNormal;`,
    );
    sh.fragmentShader =
      'uniform sampler2D uRust;\nuniform vec4 uCond;\nuniform vec3 uFrame;\nvarying vec3 vCarPos;\nvarying vec3 vCarN;\n' +
      sh.fragmentShader
        .replace(
          '#include <color_fragment>',
          `#include <color_fragment>
          vec2 cuv = vec2(vMapUv.x, ${flipY ? '1.0 - vMapUv.y' : 'vMapUv.y'});
          vec2 cell = floor(clamp(cuv, 0.0, 0.9999) * vec2(16.0, 4.0));
          float paintM = cell == vec2(13.0, 1.0) ? 1.0 : 0.0;
          float metalM = (cell == vec2(7.0, 2.0) || cell == vec2(13.0, 2.0)) ? 1.0 : 0.0;
          float darkM = cell == vec2(5.0, 2.0) ? 1.0 : 0.0;
          vec3 cn = normalize(vCarN);
          vec3 an = abs(cn);
          vec3 cp = vCarPos * uFrame.x;
          vec2 tuv = an.y > max(an.x, an.z) ? cp.xz : (an.x > an.z ? cp.zy : cp.xy);
          vec3 rs = texture2D(uRust, tuv * 0.3 + uCond.w).rgb;
          vec3 rb = texture2D(uRust, tuv * 0.12 + uCond.w + 0.37).rgb;
          float broad = smoothstep(0.2, 0.55, dot(rb, vec3(0.333)));
          float h = clamp((vCarPos.y - uFrame.y) / max(uFrame.z - uFrame.y, 1e-4), 0.0, 1.0);
          float up = smoothstep(0.35, 0.9, cn.y);
          vec3 base = diffuseColor.rgb;
          float lum = dot(base, vec3(0.2126, 0.7152, 0.0722));
          // sun-bleached paint: chalky, desaturated, strongest on the roof/hood; hue stays readable
          float fadeM = clamp(paintM * uCond.x * (0.7 + 0.3 * up) * (0.75 + 0.25 * broad), 0.0, 1.0);
          vec3 chalk = mix(base, vec3(lum) * vec3(1.35, 1.0, 0.8), 0.45) * 0.9 + vec3(0.2, 0.15, 0.1);
          diffuseColor.rgb = mix(base, chalk, fadeM);
          // desert dust: grime rising from the sills with a ragged edge + light film on top surfaces
          float rise = smoothstep(0.0, 0.2, 0.58 - h + (rs.g - 0.35) * 0.6);
          float dirtM = clamp((paintM + metalM + 0.8 * darkM) * uCond.y * (rise * 0.9 + up * 0.55 * broad), 0.0, 0.92);
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.52, 0.33, 0.19) * (0.85 + 0.3 * rs.g), dirtM);
          // rust: the texture's own rust spots (red - blue), more near the ground, gated by broad patches
          float spots = smoothstep(0.03, 0.17, rs.r - rs.b);
          float rustM = clamp((paintM + 0.8 * metalM) * uCond.z * spots * (0.45 + 0.55 * (1.0 - smoothstep(0.2, 0.8, h))) * (0.6 + 0.6 * broad), 0.0, 1.0);
          diffuseColor.rgb = mix(diffuseColor.rgb, rs * vec3(0.72, 0.46, 0.34), rustM);
          float wornM = max(max(fadeM * 0.6, dirtM), rustM);`,
        )
        .replace(
          '#include <roughnessmap_fragment>',
          `#include <roughnessmap_fragment>
          roughnessFactor = mix(roughnessFactor, 0.95, wornM);`,
        );
  };
  return m;
}
