# Roadmap

| # | Phase | Scope | Status |
|---|---|---|---|
| 0 | Foundation | Inspect repo, requirements, asset policy, architecture, docs, inspect assets | **Done 2026-12-01** |
| 1 | Asset Lab | Manifest, viewer, materials, lighting, camera, choose initial production assets | **In progress** |
| 2 | Core prototype | Small yard, one vehicle, delivery, inspection, removable parts, part sales, hydraulic press, destruction animation, basic economy, one meaningful upgrade, basic save, basic analytics | Not started |
| 3 | Validation | Real players; measure first interaction/reward/session; find repetition; improve feedback, progression, usability; fix critical bugs | — |
| 4 | Automation | Employees, mechanical equipment, conveyors, sorting, automated production, strategic decisions | — |
| 5 | Content | Only after core loop shows engagement: vehicles, equipment, resources, areas, contracts, smelting, manufacturing, long-term progression | — |
| 6 | Publishing prep | Platform integrations, ads, perf, mobile + save testing, polish, license verification, RC | — |
| 7 | Launch & iterate | Publish only when quality met; monitor analytics/retention; iterate; paid traffic only after validated engagement | — |

## Phase 1 status (2026-12-01, runtime-checked)
- Done: manifest generator (397 models: 309 GLB, 88 FBX; 6 packs), loaders GLB/FBX/OBJ with disposal, browser/search/categories/format filter, persp/ortho + iso/front/side/top presets, auto-center, grid/ground (scale-aware), scale/rotation, material inspection + overrides + reset, lights/shadows/background, animation playback, full hierarchy with per-node visibility, visual presets (save/apply/export/import), production-only asset copy in build, `#model=` deep links.
- Missing: shared material library (`ART_DIRECTION.md`); palette check in-engine; selection list of production assets; asset comparison view.

## Next smallest task
Decide unit normalization for FBX packs (cm vs Kenney units), then start the production asset shortlist + shared material library.
