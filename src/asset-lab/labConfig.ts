import type { LightingPresetId } from './viewer/lighting';
import type { Look } from './styling/lookSet';

export type CameraMode = 'perspective' | 'orthographic';
export type CameraPreset = 'fit' | 'iso' | 'front' | 'side' | 'top';
export type ShadowQuality = 512 | 1024 | 2048 | 4096;
export type MaterialOverride = Partial<{ color: string; metalness: number; roughness: number }>;
export type LabMode = 'lab' | 'yard';

export const VIEW_DEFAULTS = {
  lighting: 'daylight' as LightingPresetId,
  look: 'original' as Look,
  grid: true,
  ground: true,
  background: '#1a1c1f',
  /** Multipliers on top of the lighting preset. */
  keyLight: 1,
  envLight: 1,
  shadows: true,
  shadowQuality: 2048 as ShadowQuality,
  shadowIntensity: 0.8,
};
export type ViewSettings = typeof VIEW_DEFAULTS;
