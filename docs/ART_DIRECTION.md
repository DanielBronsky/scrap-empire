# Art direction

**Approved style: Stylized Industrial Low Poly 3D.**

- Isometric orthographic camera; miniature, coherent industrial world.
- Colorful vehicles, massive machinery, clear silhouettes.
- Saturated but controlled colors; soft shadows; pleasant lighting; matte/semi-gloss materials; industrial details; bevels where available.

Avoid: generic AI aesthetics, photorealism, overly dark scenes, mixed asset styles, random colors, visual noise, heavy post-processing, mobile-unfriendly geometry.

## Palette (initial — refine through real rendering)
| Role | Color |
|---|---|
| Machinery yellow | `#F4B334` |
| Machinery orange | `#E67B35` |
| Graphite | `#39454E` |
| Steel | `#A4B1BA` |
| Concrete / ground | `#C3B39B` |
| Asphalt | `#68717A` |
| Rust | `#A26945` |
| Vegetation | `#799653` |

## Reusable materials (implemented: `src/asset-lab/styling/materialLibrary.ts`)
Vehicle paint, industrial yellow/orange, painted metal, graphite, steel, aluminium, copper, rubber, concrete, asphalt, rust, glass, wood, light (emissive), atlas matte / semi-gloss.
Mapping rule: by material name (`Yellow`, `Grey`, `Windows`, `Headlights`…), atlas presence and library. Kenney atlas materials keep their texture colors (surface only).

## Lighting presets (implemented: `src/asset-lab/viewer/lighting.ts`)
Original — neutral white, Neutral tone mapping · **Industrial Daylight — warm sun, soft PCF shadows, ACES (default game look)** · Premium Stylized — + cool rim light, stronger env reflections.

## Findings from the demo yard (2026-12-01)
- Kenney Car Kit, Anker and Quaternius sit together acceptably after styling; Anker/Quaternius colors map cleanly onto the palette.
- Kenney Factory Kit and City Industrial use a lavender/blue palette → clashes with yellow/orange/graphite. Open decision in `DECISIONS.md`.
- Pack units differ (Kenney ≈ tiles, FBX = cm) → per-pack normalization needed before Phase 2.

## Lighting
Directional key + hemisphere/ambient, environment reflections when appropriate, optimized shadows, consistent tone mapping and color management. Expensive effects optional and performance-aware.

## Asset rules
Only verified human-made assets (`ASSET_CREDITS.md`). Promo screenshots/thumbnails from real gameplay renders. Mixing Kenney / Anker / Quaternius styles must be checked in Asset Lab for consistency.
