import derived from '../../derived-assets/manifest.json';

/**
 * Derived (recolored) copies of Kenney palette atlases — see derived-assets/recolor.config.json.
 * They are used by the *styled* look only; the original look always shows the untouched atlas.
 */
export interface AtlasVariant {
  library: string;
  id: string;
  label: string;
  /** Project-relative path of the derived PNG. */
  file: string;
  source: string;
  cells: string[];
}

export const ATLAS_VARIANTS = derived as AtlasVariant[];

/** 'original' = keep the author's atlas in the styled look too. */
export const ORIGINAL_ATLAS = 'original';

const LIBRARY_DEFAULT: Record<string, string> = {
  'factory-kit': 'scrap-yellow',
  'city-kit-industrial': 'scrap-steel',
  'car-kit': 'scrap-neutral',
  'building-kit': 'scrap-neutral',
};

/**
 * Equipment groups that need a different mapping than their pack default
 * (yellow/orange only on machinery and moving parts, neutral steel on structure).
 */
const GROUP_RULES: { library: string; match: RegExp; variant: string }[] = [
  { library: 'factory-kit', match: /^(hopper|scanner|robot-arm)/, variant: 'scrap-orange' },
  { library: 'factory-kit', match: /^(structure|floor|catwalk|pipe|door|top|cog)/, variant: 'scrap-steel' },
  { library: 'city-kit-industrial', match: /^shipping-container/, variant: 'scrap-container-grey' },
];

export function variantsFor(libraryId: string): AtlasVariant[] {
  return ATLAS_VARIANTS.filter((v) => v.library === libraryId);
}

/** Default styled atlas variant id for a model, or null when its pack has no derived atlas. */
export function defaultVariant(modelId: string, libraryId: string): string | null {
  const name = modelId.split('/').pop() ?? modelId;
  const rule = GROUP_RULES.find((r) => r.library === libraryId && r.match.test(name));
  const id = rule?.variant ?? LIBRARY_DEFAULT[libraryId];
  return id && ATLAS_VARIANTS.some((v) => v.library === libraryId && v.id === id) ? id : null;
}

/** Resolves a variant id ('original' / null = none) to its entry for this library. */
export function findVariant(libraryId: string, id: string | null): AtlasVariant | null {
  if (!id || id === ORIGINAL_ATLAS) return null;
  return ATLAS_VARIANTS.find((v) => v.library === libraryId && v.id === id) ?? null;
}
