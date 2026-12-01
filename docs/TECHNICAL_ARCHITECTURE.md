# Technical architecture

## Stack
TypeScript, Vite, React, Three.js, React Three Fiber, Drei, Zustand (see `package.json`). Don't replace working tech or add deps without justification + approval. Production formats: prefer GLB/glTF; FBX/OBJ only when no GLB exists.

## Current code (Phase 1 — Asset Lab = internal tool, separate from the future game)
```
asset-lab.html + vite.lab.config.ts   lab entry/config; build → dist-asset-lab/ (copies only the preferred format per model + textures, previews, licenses)
scripts/build-manifest.mjs            asset-library/ → asset-manifest.json (formats, materials, nodes, animations, category, tags)
scripts/asset-categories.mjs          category/tag rules (15 categories; from file names + pack previews)
src/asset-lab/store.ts, labConfig.ts  Zustand state: mode lab|yard, selection↔URL (#model= / #mode=yard), camera, view, edits, presets
src/asset-lab/presets.ts              visual presets: validation, localStorage, JSON export/import
src/asset-lab/styling/                materialLibrary.ts (palette + reusable recipes), lookSet.ts (original↔styled pairs, disposal)
src/asset-lab/viewer/                 Viewport (camera rig, lights), lighting.ts (3 presets), ModelStage, loadModel
src/asset-lab/yard/                   yardLayout.ts (demo placements, data) + YardScene.tsx
src/asset-lab/ui/                     panels, toolbar, controls
```
`src/` outside `asset-lab/` is reserved for the game (Phase 2). The game must get its own Vite config and copy only assets it uses.

## Target structure (proposal — grow into it, don't restructure blindly)
```
src/ core/ game/{state,systems,economy,production,vehicles,machinery,inventory,construction,progression}
     rendering/{materials,lighting,animations,particles} assets/
     services/{ads,analytics,save,audio,platform} ui/ config/ types/ utils/
```

## Principles
- Gameplay state independent of rendering; Three.js objects never authoritative; scene rebuilt from state.
- Simulation not frame-rate dependent; separate simulation from rendering where appropriate.
- Consistent (transactional) economy updates with unique transaction ids.
- Platform, ads, analytics, persistence isolated behind interfaces; analytics never blocks gameplay.
- Balance/config values centralized in `config/`, not hardcoded.
- Modular and testable; no premature overengineering.

## Asset Lab requirements (Phase 1)
Library browser, categories, search, preview, rotate/zoom, ortho + perspective + isometric preset, auto-center, grid, ground, scale, material inspection (base color / roughness / metalness), lighting + shadow controls, background, reset materials, **save visual presets**, list animation clips, hierarchy + separable components.
Load on demand, never whole library in GPU memory, dispose on switch, never alter original geometry/materials on disk.

Status 2026-12-01: all items implemented, plus Original/Styled material comparison (key C), 3 lighting presets, Kenney atlas variations, demo yard. Runtime-verified in headless Chrome (GLB, animated GLB, multi-part GLB, FBX Anker, FBX Quaternius). Visual presets = view + camera mode + optional material overrides keyed by material *name*; stored in localStorage, exportable as JSON. FBX materials are Phong → metalness/roughness shown as n/a.

## Rendering
- Shadows: PCF + `shadow.radius` (PCFSoftShadowMap was removed from three). Meshes get a per-model `customDepthMaterial` (see `styling/lookSet.ts`): three's shared depth material otherwise keeps a disposed texture of the previous model and re-uploads it (WebGL errors + leak).
- Color: sRGB output; tone mapping per lighting preset (Neutral for Original, ACES for Daylight/Premium).
Reusable materials (see `ART_DIRECTION.md`), consistent lighting/tone mapping/color management, optional performance-aware effects. Machinery animated via transforms.

## Performance
From first prototype. When justified: lazy loading, caching, geometry/material reuse, instancing, atlases, sized textures, frustum culling, adaptive quality, configurable shadow resolution and DPR, pooling, disposal, cheap particles.
Avoid excess React re-renders, per-frame allocations, per-frame updates of everything; production must scale with machine count.
Targets: 60 FPS typical desktop; stable on mobile; low-quality mode; small initial download; no unused models/deps. Measure, don't assume.

## Mobile / browser
Targets: Chrome/Safari/Firefox desktop, Chrome Android, Safari iOS, platform WebViews/iframes.
Must handle: mouse + touch, responsive UI, canvas resize, DPR, safe areas, orientation change, background tab / visibility, audio interruption, WebGL context loss, save restore after suspension, iframe embedding.

## Blender / token efficiency
No Blender MCP unless asked; no model generation; no remodelling existing assets; prefer human-made models + primitives; avoid needless conversions.
