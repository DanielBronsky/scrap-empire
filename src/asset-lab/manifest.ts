import raw from '../../asset-manifest.json';

export type ModelFormat = 'glb' | 'gltf' | 'fbx' | 'obj';

export interface AssetLibrary {
  id: string;
  dir: string;
  name: string;
  version: string | null;
  author: string | null;
  license: string | null;
  licenseUrl: string | null;
  licenseFile: string | null;
  sourceFile: string | null;
  sourceUrl: string | null;
  creationDate: string | null;
  formatsAvailable: ModelFormat[];
  textureVariations: string[];
  modelCount: number;
}

export interface AssetModel {
  id: string;
  name: string;
  library: string;
  /** One of manifest.categories (scripts/asset-categories.mjs). */
  category: string;
  /** Secondary categories and traits (e.g. "separate-wheels", "animated"). */
  tags: string[];
  /** File-name prefix shared with sibling models, if any. */
  family: string | null;
  preferredFormat: ModelFormat;
  path: string;
  formats: Partial<Record<ModelFormat, string>>;
  preview: string | null;
  materials?: (string | null)[];
  textures?: string[];
  animations?: (string | null)[];
  nodes?: (string | null)[];
  hasComponents?: boolean;
  skinned?: boolean;
  triangles?: number | null;
}

interface Manifest {
  generatedAt: string;
  categories: string[];
  byCategory: Record<string, number>;
  libraries: AssetLibrary[];
  models: AssetModel[];
}

export const manifest = raw as unknown as Manifest;

export const libraryById = new Map(manifest.libraries.map((l) => [l.id, l]));
export const modelById = new Map(manifest.models.map((m) => [m.id, m]));

/** Project-relative path → URL served by Vite (dev: project root, prod: copied into dist). */
export function assetUrl(p: string): string {
  return import.meta.env.BASE_URL + p.split('/').map(encodeURIComponent).join('/');
}
