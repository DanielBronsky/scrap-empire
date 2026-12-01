import * as THREE from 'three';

export type LightingPresetId = 'original' | 'daylight' | 'premium';

export interface LightingPreset {
  label: string;
  description: string;
  toneMapping: THREE.ToneMapping;
  exposure: number;
  hemisphere: { sky: string; ground: string; intensity: number };
  /** Key (sun) light; direction is relative to the scene radius. */
  key: { color: string; intensity: number; dir: [number, number, number] };
  /** Optional rim/back light without shadows, for silhouette separation. */
  rim: { color: string; intensity: number; dir: [number, number, number] } | null;
  environment: number;
  /** PCF shadow blur radius (soft shadows). */
  shadowRadius: number;
}

/** All presets light the same, unmodified model; only lights / tone mapping change. */
export const LIGHTING_PRESETS: Record<LightingPresetId, LightingPreset> = {
  original: {
    label: 'Original',
    description: 'Neutral white light for inspecting assets as authored.',
    toneMapping: THREE.NeutralToneMapping,
    exposure: 1,
    hemisphere: { sky: '#ffffff', ground: '#8a8a8a', intensity: 0.8 },
    key: { color: '#ffffff', intensity: 2.2, dir: [2.5, 4, 1.8] },
    rim: null,
    environment: 0.5,
    shadowRadius: 1,
  },
  daylight: {
    label: 'Industrial Daylight',
    description: 'Warm low sun, soft shadows, saturated but controlled colors. Main game look.',
    toneMapping: THREE.ACESFilmicToneMapping,
    exposure: 1.0,
    // warm sun from the front-left (shadows fall away from the iso camera), sky-blue fill, warm bounce
    hemisphere: { sky: '#d3e4ff', ground: '#9a8262', intensity: 1.05 },
    key: { color: '#ffd7a3', intensity: 3.4, dir: [-2.2, 4.2, 2.6] },
    rim: null,
    environment: 0.4,
    shadowRadius: 4,
  },
  premium: {
    label: 'Premium Stylized',
    description: 'Stronger key + cool rim light for volume, controlled reflections.',
    toneMapping: THREE.ACESFilmicToneMapping,
    exposure: 0.92,
    hemisphere: { sky: '#c4d8ff', ground: '#7a6450', intensity: 0.75 },
    key: { color: '#ffe6c4', intensity: 3.4, dir: [-2.6, 4.4, 1.8] },
    rim: { color: '#a9cdff', intensity: 1.3, dir: [3, 2.2, -3.2] },
    environment: 0.6,
    shadowRadius: 3,
  },
};
