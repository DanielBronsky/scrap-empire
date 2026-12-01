# Technical architecture

## Stack
TypeScript, Vite, React, Three.js, React Three Fiber, Drei, Zustand (see `package.json`). Don't replace working tech or add deps without justification + approval. Production formats: prefer GLB/glTF; FBX/OBJ only when no GLB exists.

## Current code (Phase 1 — Asset Lab)
```
scripts/build-manifest.mjs   scans asset-library/ → asset-manifest.json (libraries, models, formats, materials, nodes, animations)
vite.config.ts               build plugin copies only preferred format + textures + previews + licenses to dist
src/main.tsx, src/App.tsx    entry + 3-panel layout
src/manifest.ts              manifest types
src/labConfig.ts             shared lab types + VIEW_DEFAULTS
src/store.ts                 Zustand lab state (selection↔URL #model=, camera, view, per-model edits, presets)
src/presets.ts               visual presets: validation, localStorage, JSON export/import
src/viewer/                  Viewport (Canvas, lights, RoomEnvironment), ModelStage, loadModel (GLTF/FBX/OBJ + dispose)
src/ui/                      Left (browser), Right (materials/view), toolbar, controls
```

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

Status 2026-12-01: all items implemented. Runtime-verified in headless Chrome (GLB, animated GLB, multi-part GLB, FBX Anker, FBX Quaternius). Visual presets = view + camera mode + optional material overrides keyed by material *name*; stored in localStorage, exportable as JSON. FBX materials are Phong → metalness/roughness shown as n/a.

## Rendering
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
