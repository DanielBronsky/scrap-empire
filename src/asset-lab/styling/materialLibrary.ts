import * as THREE from 'three';

/** Scrap Empire palette (docs/ART_DIRECTION.md). */
export const PALETTE = {
  yellow: '#F4B334',
  orange: '#E67B35',
  graphite: '#39454E',
  steel: '#A4B1BA',
  concrete: '#C3B39B',
  asphalt: '#68717A',
  rust: '#A26945',
  vegetation: '#799653',
} as const;

export interface MaterialRecipe {
  /** null = keep the original color (e.g. vehicle paint, textured atlases). */
  color: string | null;
  roughness: number;
  metalness: number;
  emissive?: number; // fraction of base color used as emissive
}

/** Reusable material configurations (ART_DIRECTION "Reusable materials"). */
export const MATERIAL_LIBRARY = {
  vehiclePaint: { color: null, roughness: 0.38, metalness: 0.25 },
  industrialYellow: { color: PALETTE.yellow, roughness: 0.5, metalness: 0.2 },
  industrialOrange: { color: PALETTE.orange, roughness: 0.5, metalness: 0.2 },
  paintedMetal: { color: null, roughness: 0.55, metalness: 0.15 },
  graphite: { color: PALETTE.graphite, roughness: 0.6, metalness: 0.3 },
  steel: { color: PALETTE.steel, roughness: 0.42, metalness: 0.6 },
  aluminium: { color: '#C9D0D6', roughness: 0.35, metalness: 0.7 },
  copper: { color: '#B87333', roughness: 0.35, metalness: 0.8 },
  rubber: { color: '#2A2E33', roughness: 0.92, metalness: 0 },
  concrete: { color: PALETTE.concrete, roughness: 0.95, metalness: 0 },
  asphalt: { color: PALETTE.asphalt, roughness: 0.97, metalness: 0 },
  rust: { color: PALETTE.rust, roughness: 0.85, metalness: 0.2 },
  glass: { color: '#2B3C48', roughness: 0.1, metalness: 0.3 },
  wood: { color: null, roughness: 0.85, metalness: 0 },
  light: { color: null, roughness: 0.3, metalness: 0, emissive: 0.45 },
  /** Kenney-style shared palette atlas: tune the surface only, the texture keeps the colors. */
  atlasMatte: { color: null, roughness: 0.68, metalness: 0.08 },
  atlasSemiGloss: { color: null, roughness: 0.48, metalness: 0.15 },
} satisfies Record<string, MaterialRecipe>;

export type RecipeName = keyof typeof MATERIAL_LIBRARY;

const luminance = (c: THREE.Color) => 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b;

/**
 * Picks a recipe for an original material. Rules use only facts we have:
 * material name, whether it uses a texture atlas, its original color, and the library.
 */
export function chooseRecipe(m: THREE.Material, libraryId: string): RecipeName {
  const name = m.name.toLowerCase().replace(/[\s_.-]*\d+$/, '').trim();
  const color = (m as THREE.MeshStandardMaterial).color as THREE.Color | undefined;
  const hasMap = !!(m as THREE.MeshStandardMaterial).map;

  if (/glass|window/.test(name)) return 'glass';
  if (/lights?$/.test(name)) return 'light'; // Headlights, TailLights… (not "LightBlue")
  // Painted machinery and vehicles: slightly glossy; buildings/structures: matte.
  if (hasMap) return /specular/.test(name) || libraryId === 'factory-kit' || libraryId === 'car-kit' ? 'atlasSemiGloss' : 'atlasMatte';
  if (/yellow/.test(name)) return 'industrialYellow';
  if (/orange/.test(name)) return 'industrialOrange';
  if (/black/.test(name)) return 'rubber';
  if (/gr[ae]y/.test(name)) return color && luminance(color) < 0.05 ? 'rubber' : 'steel';
  if (/brown/.test(name)) return 'wood';
  if (libraryId === 'lowpoly-cars') return 'vehiclePaint';
  return 'paintedMetal';
}

/** Builds the styled counterpart of an original material. The original is never modified. */
export function createStyledMaterial(original: THREE.Material, recipeName: RecipeName): THREE.MeshStandardMaterial {
  const r: MaterialRecipe = MATERIAL_LIBRARY[recipeName];
  const src = original as THREE.MeshStandardMaterial;
  const styled = new THREE.MeshStandardMaterial({
    name: original.name,
    map: src.map ?? null,
    color: r.color ?? (src.color ? src.color.clone() : '#ffffff'),
    roughness: r.roughness,
    metalness: r.metalness,
    transparent: original.transparent,
    opacity: original.opacity,
    side: original.side,
    vertexColors: (original as THREE.MeshStandardMaterial).vertexColors ?? false,
  });
  if (r.emissive) styled.emissive.copy(styled.color).multiplyScalar(r.emissive);
  return styled;
}
