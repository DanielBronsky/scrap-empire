import { create } from 'zustand';
import { modelById, type ModelFormat } from './manifest';
import { VIEW_DEFAULTS, type CameraMode, type CameraPreset, type LabMode, type MaterialOverride } from './labConfig';
import type { MaterialSlot } from './styling/lookSet';
import { loadPresets, storePresets, type VisualPreset } from './presets';
import type { Normalization } from '../assets/scale';

export { VIEW_DEFAULTS };
export type { CameraMode, CameraPreset, LabMode, MaterialOverride, ShadowQuality } from './labConfig';

export interface HierarchyNode {
  uuid: string;
  name: string;
  type: string;
  depth: number;
}

export interface LoadedModel {
  modelId: string;
  /** Original material ↔ styled counterpart pairs (see styling/lookSet.ts). */
  slots: MaterialSlot[];
  /** Full node hierarchy (depth-first), excluding the loader's root. */
  hierarchy: HierarchyNode[];
  animations: string[];
  meshes: number;
  triangles: number;
  vertices: number;
  /** Original bounding-box size in source units. */
  size: [number, number, number];
  /** Bounding-sphere radius in source units. */
  radius: number;
  /** Metadata normalization (src/assets/scale.ts) without the lab's preview multiplier. */
  normalization: Normalization;
  normalizedSize: [number, number, number];
}

const MODEL_EDIT_DEFAULTS = {
  scale: 1,
  rotation: [0, 0, 0] as [number, number, number],
  overrides: {} as Record<string, MaterialOverride>,
  hidden: {} as Record<string, boolean>,
  animation: null as string | null,
  /** Alternative texture atlas shipped with the pack (project-relative path), null = default. */
  atlas: null as string | null,
  /** Derived (recolored) atlas for the styled look: variant id, 'original', or null = model default. */
  paletteVariant: null as string | null,
};

interface LabState {
  mode: LabMode;

  // browser
  libraryId: string | null;
  category: string | null;
  search: string;
  format: ModelFormat | null;
  selectedId: string | null;

  // loading
  loaded: LoadedModel | null;
  yardStats: { models: number; instances: number; triangles: number; materials: number } | null;
  loading: boolean;
  error: string | null;

  // camera
  cameraMode: CameraMode;
  cameraRequest: { preset: CameraPreset; n: number };

  // view
  view: typeof VIEW_DEFAULTS;

  // world scale (src/assets/scale.ts): true = metres via metadata, false = raw source units
  normalized: boolean;
  /** Show a 1.75 m human reference next to the model. */
  humanRef: boolean;

  // per-model edits
  /** Uniform multiplier on top of the normalization (scale override preview). */
  scale: number;
  rotation: [number, number, number];
  overrides: Record<string, MaterialOverride>;
  hidden: Record<string, boolean>;
  animation: string | null;
  atlas: string | null;
  paletteVariant: string | null;

  // saved looks
  presets: VisualPreset[];

  setMode: (m: LabMode) => void;
  setLibrary: (id: string | null) => void;
  setCategory: (c: string | null) => void;
  setSearch: (s: string) => void;
  setFormat: (f: ModelFormat | null) => void;
  select: (id: string) => void;

  setLoading: () => void;
  setLoaded: (m: LoadedModel) => void;
  setError: (e: string) => void;

  setCameraMode: (m: CameraMode) => void;
  requestCamera: (p: CameraPreset) => void;

  setView: <K extends keyof typeof VIEW_DEFAULTS>(k: K, v: (typeof VIEW_DEFAULTS)[K]) => void;

  setScale: (s: number) => void;
  setRotation: (axis: 0 | 1 | 2, deg: number) => void;
  setOverride: (uuid: string, o: MaterialOverride) => void;
  resetMaterial: (uuid: string) => void;
  toggleHidden: (uuid: string) => void;
  setAnimation: (name: string | null) => void;
  setAtlas: (path: string | null) => void;
  setPaletteVariant: (id: string | null) => void;
  setNormalized: (on: boolean) => void;
  setHumanRef: (on: boolean) => void;

  savePreset: (name: string, withMaterials: boolean) => void;
  applyPreset: (name: string) => void;
  deletePreset: (name: string) => void;
  importPresets: (presets: VisualPreset[]) => void;

  resetModelEdits: () => void;
  resetAll: () => void;
}

function setPresets(presets: VisualPreset[]) {
  storePresets(presets);
  return { presets };
}

/** Selected model is mirrored in the URL hash so views can be shared/bookmarked. */
function modelFromHash(): string | null {
  const id = new URLSearchParams(location.hash.slice(1)).get('model');
  return id && modelById.has(id) ? id : null;
}

const START_IN_YARD = new URLSearchParams(location.hash.slice(1)).get('mode') === 'yard';

export const useLab = create<LabState>()((set, get) => ({
  mode: START_IN_YARD ? 'yard' : 'lab',
  libraryId: null,
  category: null,
  search: '',
  format: null,
  selectedId: modelFromHash(),

  loaded: null,
  yardStats: null,
  loading: false,
  error: null,

  cameraMode: START_IN_YARD ? 'orthographic' : 'perspective',
  cameraRequest: { preset: START_IN_YARD ? 'iso' : 'fit', n: 0 },

  view: START_IN_YARD ? { ...VIEW_DEFAULTS, look: 'styled', grid: false } : { ...VIEW_DEFAULTS },
  normalized: true,
  humanRef: true,
  ...MODEL_EDIT_DEFAULTS,
  presets: loadPresets(),

  setMode: (mode) => {
    if (mode === get().mode) return;
    // The demo yard is a fixed isometric game view; the lab keeps the user's camera.
    set((s) => ({
      mode,
      loaded: null,
      loading: false,
      error: null,
      cameraMode: mode === 'yard' ? 'orthographic' : 'perspective',
      cameraRequest: { preset: mode === 'yard' ? 'iso' : 'fit', n: s.cameraRequest.n + 1 },
      view: mode === 'yard' ? { ...s.view, look: 'styled', grid: false } : { ...s.view, grid: true },
    }));
    const id = get().selectedId;
    history.replaceState(null, '', mode === 'yard' ? '#mode=yard' : id ? `#model=${encodeURIComponent(id)}` : '#');
  },
  setLibrary: (libraryId) => set({ libraryId, category: null }),
  setCategory: (category) => set({ category }),
  setSearch: (search) => set({ search }),
  setFormat: (format) => set({ format }),
  select: (id) => {
    if (id === get().selectedId) return;
    set({ selectedId: id, ...MODEL_EDIT_DEFAULTS, overrides: {}, hidden: {} });
    history.replaceState(null, '', `#model=${encodeURIComponent(id)}`);
  },

  setLoading: () => set({ loading: true, error: null, loaded: null }),
  setLoaded: (loaded) =>
    set((s) => ({ loaded, loading: false, error: null, cameraRequest: { preset: 'fit', n: s.cameraRequest.n + 1 } })),
  setError: (error) => set({ error, loading: false, loaded: null }),

  setCameraMode: (cameraMode) => set({ cameraMode }),
  requestCamera: (preset) =>
    set((s) => ({
      cameraRequest: { preset, n: s.cameraRequest.n + 1 },
      // A true isometric view is orthographic.
      cameraMode: preset === 'iso' ? 'orthographic' : s.cameraMode,
    })),

  setView: (k, v) => set((s) => ({ view: { ...s.view, [k]: v } })),

  setScale: (scale) => set({ scale }),
  setRotation: (axis, deg) =>
    set((s) => {
      const rotation = [...s.rotation] as [number, number, number];
      rotation[axis] = deg;
      return { rotation };
    }),
  setOverride: (uuid, o) => set((s) => ({ overrides: { ...s.overrides, [uuid]: { ...s.overrides[uuid], ...o } } })),
  resetMaterial: (uuid) =>
    set((s) => {
      const overrides = { ...s.overrides };
      delete overrides[uuid];
      return { overrides };
    }),
  toggleHidden: (uuid) => set((s) => ({ hidden: { ...s.hidden, [uuid]: !s.hidden[uuid] } })),
  setAnimation: (animation) => set({ animation }),
  setAtlas: (atlas) => set({ atlas }),
  // A derived atlas only exists in the styled look, so picking one switches to it.
  setPaletteVariant: (paletteVariant) =>
    set((s) => ({ paletteVariant, view: paletteVariant === 'original' ? s.view : { ...s.view, look: 'styled' } })),
  setNormalized: (normalized) => set((s) => ({ normalized, cameraRequest: { preset: 'fit', n: s.cameraRequest.n + 1 } })),
  setHumanRef: (humanRef) => set({ humanRef }),

  savePreset: (name, withMaterials) => {
    const { loaded, overrides, view, cameraMode, selectedId, presets } = get();
    let materials: Record<string, MaterialOverride> | null = null;
    if (withMaterials && loaded) {
      materials = {};
      for (const m of loaded.slots) if (overrides[m.id] && m.name) materials[m.name] = { ...overrides[m.id] };
      if (!Object.keys(materials).length) materials = null;
    }
    const preset: VisualPreset = {
      name: name.trim().slice(0, 60),
      createdAt: new Date().toISOString(),
      view: { ...view },
      cameraMode,
      modelId: selectedId,
      materials,
    };
    set(setPresets([...presets.filter((p) => p.name !== preset.name), preset]));
  },
  applyPreset: (name) => {
    const { presets, loaded } = get();
    const p = presets.find((x) => x.name === name);
    if (!p) return;
    const patch: Partial<LabState> = { view: { ...p.view }, cameraMode: p.cameraMode };
    if (p.materials && loaded) {
      const overrides: Record<string, MaterialOverride> = {};
      for (const m of loaded.slots) if (p.materials[m.name]) overrides[m.id] = { ...p.materials[m.name] };
      patch.overrides = overrides;
    }
    set(patch);
  },
  deletePreset: (name) => set(setPresets(get().presets.filter((p) => p.name !== name))),
  importPresets: (incoming) => {
    const names = new Set(incoming.map((p) => p.name));
    set(setPresets([...get().presets.filter((p) => !names.has(p.name)), ...incoming]));
  },

  resetModelEdits: () => set({ ...MODEL_EDIT_DEFAULTS, overrides: {}, hidden: {} }),
  resetAll: () =>
    set((s) => ({
      ...MODEL_EDIT_DEFAULTS,
      overrides: {},
      hidden: {},
      normalized: true,
      humanRef: true,
      view: { ...VIEW_DEFAULTS },
      cameraMode: 'perspective',
      cameraRequest: { preset: 'fit', n: s.cameraRequest.n + 1 },
    })),
}));
