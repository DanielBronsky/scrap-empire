import { VIEW_DEFAULTS, type CameraMode, type MaterialOverride, type ShadowQuality } from './labConfig';

/**
 * A saved look: scene/lighting settings, optionally with material overrides.
 * Materials are keyed by material *name* (uuids change on every load), so a preset
 * saved on one model can be applied to any model that uses the same material names.
 */
export interface VisualPreset {
  name: string;
  createdAt: string;
  view: typeof VIEW_DEFAULTS;
  cameraMode: CameraMode;
  /** Model the preset was saved on (informational). */
  modelId: string | null;
  materials: Record<string, MaterialOverride> | null;
}

const KEY = 'scrap-empire.asset-lab.presets.v1';
const HEX = /^#[0-9a-f]{6}$/i;
const SHADOW_QUALITIES: ShadowQuality[] = [512, 1024, 2048, 4096];

const num = (v: unknown, min: number, max: number) => typeof v === 'number' && Number.isFinite(v) && v >= min && v <= max;

function sanitizeView(v: unknown): typeof VIEW_DEFAULTS {
  const o = (v ?? {}) as Record<string, unknown>;
  const d = VIEW_DEFAULTS;
  return {
    lighting: o.lighting === 'original' || o.lighting === 'premium' || o.lighting === 'daylight' ? o.lighting : d.lighting,
    look: o.look === 'styled' ? 'styled' : 'original',
    grid: typeof o.grid === 'boolean' ? o.grid : d.grid,
    ground: typeof o.ground === 'boolean' ? o.ground : d.ground,
    background: typeof o.background === 'string' && HEX.test(o.background) ? o.background : d.background,
    keyLight: num(o.keyLight, 0, 3) ? (o.keyLight as number) : d.keyLight,
    envLight: num(o.envLight, 0, 3) ? (o.envLight as number) : d.envLight,
    shadows: typeof o.shadows === 'boolean' ? o.shadows : d.shadows,
    shadowQuality: SHADOW_QUALITIES.includes(o.shadowQuality as ShadowQuality) ? (o.shadowQuality as ShadowQuality) : d.shadowQuality,
    shadowIntensity: num(o.shadowIntensity, 0, 1) ? (o.shadowIntensity as number) : d.shadowIntensity,
  };
}

function sanitizeMaterials(v: unknown): Record<string, MaterialOverride> | null {
  if (!v || typeof v !== 'object') return null;
  const out: Record<string, MaterialOverride> = {};
  for (const [name, raw] of Object.entries(v as Record<string, unknown>)) {
    const o = (raw ?? {}) as Record<string, unknown>;
    const m: MaterialOverride = {};
    if (typeof o.color === 'string' && HEX.test(o.color)) m.color = o.color;
    if (num(o.metalness, 0, 1)) m.metalness = o.metalness as number;
    if (num(o.roughness, 0, 1)) m.roughness = o.roughness as number;
    if (Object.keys(m).length) out[name] = m;
  }
  return Object.keys(out).length ? out : null;
}

/** Validates untrusted preset data (localStorage or an imported file); drops anything malformed. */
export function sanitizePresets(data: unknown): VisualPreset[] {
  if (!Array.isArray(data)) return [];
  return data
    .filter((p): p is Record<string, unknown> => !!p && typeof p === 'object' && typeof p.name === 'string' && !!p.name.trim())
    .map((p) => ({
      name: String(p.name).trim().slice(0, 60),
      createdAt: typeof p.createdAt === 'string' ? p.createdAt : new Date().toISOString(),
      view: sanitizeView(p.view),
      cameraMode: p.cameraMode === 'orthographic' ? 'orthographic' : 'perspective',
      modelId: typeof p.modelId === 'string' ? p.modelId : null,
      materials: sanitizeMaterials(p.materials),
    }));
}

export function loadPresets(): VisualPreset[] {
  try {
    return sanitizePresets(JSON.parse(localStorage.getItem(KEY) ?? '[]'));
  } catch {
    return [];
  }
}

export function storePresets(presets: VisualPreset[]) {
  try {
    localStorage.setItem(KEY, JSON.stringify(presets));
  } catch {
    /* storage full or disabled: presets stay in memory for this session */
  }
}

export function downloadPresets(presets: VisualPreset[]) {
  const blob = new Blob([JSON.stringify(presets, null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'asset-lab-presets.json';
  a.click();
  URL.revokeObjectURL(a.href);
}
