import { create } from 'zustand';
import type * as THREE from 'three';
import { modelById, type ModelFormat } from './manifest';
import { VIEW_DEFAULTS, type CameraMode, type CameraPreset, type MaterialOverride } from './labConfig';
import { loadPresets, storePresets, type VisualPreset } from './presets';

export { VIEW_DEFAULTS };
export type { CameraMode, CameraPreset, MaterialOverride, ShadowQuality } from './labConfig';

export interface MaterialSnapshot {
  color: string | null;
  metalness: number | null;
  roughness: number | null;
}

export interface HierarchyNode {
  uuid: string;
  name: string;
  type: string;
  depth: number;
}

export interface LoadedModel {
  modelId: string;
  materials: THREE.Material[];
  originals: Map<string, MaterialSnapshot>;
  /** Full node hierarchy (depth-first), excluding the loader's root. */
  hierarchy: HierarchyNode[];
  animations: string[];
  meshes: number;
  triangles: number;
  vertices: number;
  size: [number, number, number];
  radius: number;
}

const MODEL_EDIT_DEFAULTS = {
  scale: 1,
  rotation: [0, 0, 0] as [number, number, number],
  overrides: {} as Record<string, MaterialOverride>,
  hidden: {} as Record<string, boolean>,
  animation: null as string | null,
};

interface LabState {
  // browser
  libraryId: string | null;
  group: string | null;
  search: string;
  format: ModelFormat | null;
  selectedId: string | null;

  // loading
  loaded: LoadedModel | null;
  loading: boolean;
  error: string | null;

  // camera
  cameraMode: CameraMode;
  cameraRequest: { preset: CameraPreset; n: number };

  // view
  view: typeof VIEW_DEFAULTS;

  // per-model edits
  scale: number;
  rotation: [number, number, number];
  overrides: Record<string, MaterialOverride>;
  hidden: Record<string, boolean>;
  animation: string | null;

  // saved looks
  presets: VisualPreset[];

  setLibrary: (id: string | null) => void;
  setGroup: (g: string | null) => void;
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

export const useLab = create<LabState>()((set, get) => ({
  libraryId: null,
  group: null,
  search: '',
  format: null,
  selectedId: modelFromHash(),

  loaded: null,
  loading: false,
  error: null,

  cameraMode: 'perspective',
  cameraRequest: { preset: 'fit', n: 0 },

  view: { ...VIEW_DEFAULTS },
  ...MODEL_EDIT_DEFAULTS,
  presets: loadPresets(),

  setLibrary: (libraryId) => set({ libraryId, group: null }),
  setGroup: (group) => set({ group }),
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

  savePreset: (name, withMaterials) => {
    const { loaded, overrides, view, cameraMode, selectedId, presets } = get();
    let materials: Record<string, MaterialOverride> | null = null;
    if (withMaterials && loaded) {
      materials = {};
      for (const m of loaded.materials) if (overrides[m.uuid] && m.name) materials[m.name] = { ...overrides[m.uuid] };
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
      for (const m of loaded.materials) if (p.materials[m.name]) overrides[m.uuid] = { ...p.materials[m.name] };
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
      view: { ...VIEW_DEFAULTS },
      cameraMode: 'perspective',
      cameraRequest: { preset: 'fit', n: s.cameraRequest.n + 1 },
    })),
}));
