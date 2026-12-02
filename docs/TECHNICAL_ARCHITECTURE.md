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
src/asset-lab/devHooks.ts             dev-only window.__lab hooks for scripts (not in builds)
src/assets/scale.ts                   world scale metadata (1 unit = 1 m): pack factors, reference dims, per-model overrides, normalize()
src/assets/asset-dimensions.json      measured original bounding boxes of all models (`npm run measure`)
src/assets/atlasVariants.ts           derived atlas variants + default variant per pack / equipment group
derived-assets/                       recolored Kenney atlases (`npm run atlases`, config + report + provenance README)
scripts/recolor-atlases.mjs, lib/     deterministic atlas recolor (own PNG/GLB readers, no deps)
scripts/verify-lab.mjs, verify/       reproducible checks (`npm run verify`)
```
`src/assets/` is plain data + pure functions (no React/Three) so the Phase 2 game can reuse it.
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

## Platform, ads, monetization services (design, tasks 009 + 010 — not implemented)
Detail: `LOADING_AND_PLATFORM_SDK.md` §7 (contract, capabilities, lifecycle) and §10 (stages), `ADVERTISING.md` (state machine, placements, policies).
- `services/platform/` PlatformService contract + one independent adapter per host: Local (standalone/mock), GameMonetize, Playgama, CrazyGames (future Android, iOS, own site). `init` with timeout, never throws; idempotent `gameReady` only after `scene_ready`. Capabilities default to false until the official doc is verified.
- `services/ads/` AdManager + AdPolicy; game calls only placements. `game/pause.ts` PauseController with pause reasons (none exists today: `World.update` always runs).
- Existing services keep their roles: SessionTracker = session manager, SaveManager = save service, AnalyticsManager = analytics service. PurchaseService only in Phase 6+ and only with documented IAP.
- Future hybrid monetization (rewarded bonuses, premium currency, upgrades, cosmetics, premium, seasonal content, IAP) only where the platform documents support. Base balance never depends on ads or purchases. Rewards/purchases = ledger tx ids, idempotent; purchases confirmed by the platform before granting.
- Possible multiplayer: a local ad pause never pauses the server; purchases, resources and results are validated server-side. Not planned before the core loop is validated.

## Asset Lab requirements (Phase 1)
Library browser, categories, search, preview, rotate/zoom, ortho + perspective + isometric preset, auto-center, grid, ground, scale, material inspection (base color / roughness / metalness), lighting + shadow controls, background, reset materials, **save visual presets**, list animation clips, hierarchy + separable components.
Load on demand, never whole library in GPU memory, dispose on switch, never alter original geometry/materials on disk.

Status 2026-12-01: all items implemented, plus Original/Styled material comparison (key C), 3 lighting presets, Kenney atlas variations, demo yard. Runtime-verified in headless Chrome (GLB, animated GLB, multi-part GLB, FBX Anker, FBX Quaternius). Visual presets = view + camera mode + optional material overrides keyed by material *name*; stored in localStorage, exportable as JSON. FBX materials are Phong → metalness/roughness shown as n/a.

## World scale (Phase 1.1)
1 unit = 1 m. Model transform = uniform scale (pack `unit × scale`, or a per-model override/fit) → rotation correction about Y → offset so the bounding-box bottom-centre sits on the origin. Source geometry, hierarchy and animations untouched. Asset Lab shows Metres (default) or Source units, original vs normalized size, a 1.75 m human reference and a preview multiplier.

## Rendering
- Shadows: PCF + `shadow.radius` (PCFSoftShadowMap was removed from three). Meshes get a per-model `customDepthMaterial` (see `styling/lookSet.ts`): three's shared depth material otherwise keeps a disposed texture of the previous model and re-uploads it (WebGL errors + leak).
- Color: sRGB output; tone mapping per lighting preset (Neutral for Original, ACES for Daylight/Premium).
- Derived atlases are loaded with the original texture's settings copied (flipY, colorSpace, filters, wrap, channel) and are used only by styled materials (`LookSet.add(root, lib, styledAtlas)`).
- Yard camera: `frameBox()` fits the fixed `YARD_FRAME` box along the iso direction from the canvas size only → identical framing for tab/URL/reload; re-fit on resize (resets pan/zoom).
Reusable materials (see `ART_DIRECTION.md`), consistent lighting/tone mapping/color management, optional performance-aware effects. Machinery animated via transforms.

## Performance
From first prototype. When justified: lazy loading, caching, geometry/material reuse, instancing, atlases, sized textures, frustum culling, adaptive quality, configurable shadow resolution and DPR, pooling, disposal, cheap particles.
Avoid excess React re-renders, per-frame allocations, per-frame updates of everything; production must scale with machine count.
Targets: 60 FPS typical desktop; stable on mobile; low-quality mode; small initial download; no unused models/deps. Measure, don't assume.

Startup / loading (Task 009 audit, details `LOADING_AND_PLATFORM_SDK.md` §4–5): today every model and texture gates the first frame (historical single headless run with unfinished 008 changes: ≈ 2.37 MB, 46 requests; 12.4 s compressed / 16.9 s uncompressed JS in an emulated 4G + CPU×4 profile; real devices/hosting not tested). Target: static loader in `game.html`; critical vs deferred asset tiers; one shared atlas texture per pack (no per-GLB pack `colormap.png`); loaders split by format; `scene_ready` before `gameReady`; low-tier GPU profile from measured frame time.

## Mobile / browser
Targets: Chrome/Safari/Firefox desktop, Chrome Android, Safari iOS, platform WebViews/iframes.
Must handle: mouse + touch, responsive UI, canvas resize, DPR, safe areas, orientation change, background tab / visibility, audio interruption, WebGL context loss, save restore after suspension, iframe embedding.

## Blender / token efficiency
No Blender MCP unless asked; no model generation; no remodelling existing assets; prefer human-made models + primitives; avoid needless conversions.
