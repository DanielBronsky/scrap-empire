export type CameraMode = 'perspective' | 'orthographic';
export type CameraPreset = 'fit' | 'iso' | 'front' | 'side' | 'top';
export type ShadowQuality = 512 | 1024 | 2048 | 4096;
export type MaterialOverride = Partial<{ color: string; metalness: number; roughness: number }>;

export const VIEW_DEFAULTS = {
  grid: true,
  ground: true,
  background: '#1a1c1f',
  keyLight: 2.4,
  envLight: 0.6,
  shadows: true,
  shadowQuality: 2048 as ShadowQuality,
  shadowIntensity: 0.8,
};
export type ViewSettings = typeof VIEW_DEFAULTS;
