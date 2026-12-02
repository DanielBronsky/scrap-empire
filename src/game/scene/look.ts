import * as THREE from 'three';
import { LIGHTING_PRESETS, type LightingPreset } from '../../asset-lab/viewer/lighting';

/**
 * Visual presets of the game scene (Task 006). Purely visual: chosen by the URL, never saved, no effect
 * on gameplay state. `?look=classic` = the Phase 2.0 look (grey yard, Industrial Daylight) for comparison;
 * default `desert` = warm sandy junkyard towards docs/references/scrap-empire-target.jpg.
 */
export type VisualPreset = 'classic' | 'desert';

export interface SceneLook {
  preset: VisualPreset;
  background: string;
  lighting: LightingPreset;
  /** Half-size of the sun's orthographic shadow camera, metres. */
  shadowRange: number;
}

const DESERT_LIGHT: LightingPreset = {
  label: 'Desert Sun',
  description: 'Warm high sun from the back-left (shadows fall towards the camera-right), warm sand bounce.',
  toneMapping: THREE.ACESFilmicToneMapping,
  exposure: 1.05,
  hemisphere: { sky: '#fde8cf', ground: '#c98457', intensity: 1.05 },
  key: { color: '#ffe0b8', intensity: 3.3, dir: [-3.0, 4.6, -0.6] },
  rim: null,
  environment: 0.32,
  shadowRadius: 3,
};

export const LOOKS: Record<VisualPreset, SceneLook> = {
  classic: { preset: 'classic', background: '#b9c9d6', lighting: LIGHTING_PRESETS.daylight, shadowRange: 16 },
  desert: { preset: 'desert', background: '#e6b48d', lighting: DESERT_LIGHT, shadowRange: 20 },
};

export function presetFromUrl(search = typeof location === 'undefined' ? '' : location.search): VisualPreset {
  return new URLSearchParams(search).get('look') === 'classic' ? 'classic' : 'desert';
}

export const SCENE_LOOK: SceneLook = LOOKS[presetFromUrl()];
