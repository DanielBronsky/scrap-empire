# Art direction

**Approved style: Stylized Industrial Low Poly 3D.**

**Main visual reference (approved 2026-12-01):** `docs/references/scrap-empire-target.jpg` — warm sandy isometric scrapyard: colorful rusty car rows, scrap piles, wooden/corrugated fences, small buildings, yellow machinery, soft warm light. **Art target only — not a game asset;** never ship, trace, or derive textures/models from it.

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
- Kenney Factory Kit and City Industrial use a lavender/blue palette → clashes with yellow/orange/graphite. **Resolved in Phase 1.1** by derived atlases (`derived-assets/`): machinery bodies yellow/orange, structure steel/graphite, lavender greys neutralized, vehicle body paints kept.
- Pack units differ (Kenney ≈ tiles, FBX = cm) → **resolved in Phase 1.1** by `src/assets/scale.ts`.

## Phase 1.1 color usage
Yellow/orange only on machinery and moving parts (factory-kit default `scrap-yellow`; hoppers/scanners/robot arms `scrap-orange`); structures, conveyors, catwalks `scrap-steel`; city buildings `scrap-steel` / `scrap-concrete`; shipping containers keep red/green and get grey/rust instead of blue; Kenney car-kit greys neutralized (`scrap-neutral`). Painted machinery + vehicles semi-gloss (roughness 0.48), buildings matte, ground pads roughness 0.95.
Known: Anker named materials (e.g. blue barrels/toilet) keep their original colors.

## Desert junkyard look (Task 006, game default; `?look=classic` = Phase 2.0)
Ground: Poly Haven `red_sand` (derived 512², 6 m tile, linear tint ×≈2.6 → warm sand ≈ `#E8A87C`, normal 0.8) + soft deterministic patches; work pad `#D8BF9E`; road = darker sand strip. Sun `#FFE0B8` 3.3 from back-left (shadows fall towards camera-right), hemisphere `#FDE8CF`/`#C98457`, ACES 1.05, background `#E6B48D`. Wear = `rusty_metal_02` spots (red − blue mask) blended in world space, stronger below ~1 m; never on vehicles. Decor colours: stone `#D89A7C`, dry grass `#C9A25E`. Interactive objects keep their saturated palette colours to stay readable on sand.

## Lighting
Directional key + hemisphere/ambient, environment reflections when appropriate, optimized shadows, consistent tone mapping and color management. Expensive effects optional and performance-aware.

## Asset rules
Only verified human-made assets (`ASSET_CREDITS.md`). Promo screenshots/thumbnails from real gameplay renders. Mixing Kenney / Anker / Quaternius styles must be checked in Asset Lab for consistency.
