# Asset shortlist — Phase 2 prototype yard

Task `tasks/002-asset-shortlist.md`, 2026-12-01. Minimal set for the first loop: intake → dismantling → press → storage → sale → first automation. **Proposal, needs developer approval.** Nothing here is production-approved (see Status).

Sources: `asset-manifest.json` (ids, paths, nodes, animations), `src/assets/scale.ts` + `src/assets/asset-dimensions.json` (scale, sizes), `src/assets/atlasVariants.ts` (styled atlas). All paths below checked to exist. Full license/provenance details: `docs/ASSET_CREDITS.md` (not duplicated here).

Legend: **k** = metres per source unit applied by `normalize()` (pack / override / fit); size = normalized W × H × L in metres. Path prefix: `KC` = `asset-library/kenney_car-kit/Models/GLB format/`, `KF` = `asset-library/kenney_factory-kit_3.0/Models/GLB format/`, `KI` = `asset-library/kenney_city-kit-industrial_2.0/Models/GLB format/`, `AC` = `asset-library/ankers_construction-pack/Low Poly Construction/`.

## Status of every candidate
Authors: Kenney (kenney.nl) — CC0, license verified (local `License.txt`), **human authorship unverified**. Anker's Assets — CC0 stated only on itch.io (no file in archive), no-AI field captured automatically — **partially verified**. Quaternius — CC0 file present, pack identity + no-AI field — **partially verified**. → **Every model below is a candidate with unconfirmed authorship**; none may enter a production build until `ASSET_CREDITS.md` § "Verification still needed" is closed.

## 1. Intake — the car (one model + optional variants)
| Role | ID | Path | k | Size m | Movable components |
|---|---|---|---|---|---|
| Main car | `car-kit/sedan` | `KC/sedan.glb` | 1.4 (pack) | 2.1 × 1.8 × 3.6 | `body`, `wheel-front-left/right`, `wheel-back-left/right` |
| Variant (2nd car, same parts) | `car-kit/suv` | `KC/suv.glb` | 1.4 | 2.1 × 1.8 × 3.8 | `body`, 4 wheels (+ `wheel-back` spare) |
| Variant | `car-kit/van` | `KC/van.glb` | 1.4 | 2.1 × 1.9 × 3.8 | `body`, 4 wheels |

Kenney cars chosen over Quaternius: same atlas and style as the debris parts below. Do not mix both packs in one yard (heights differ ~40 %, see ROADMAP known issues). Quaternius `lowpoly-cars/normalcar1` (FBX, 2.0 × 1.3 × 4.6, front wheels separate, back wheels one node) is a fallback only.

## 2. Dismantling — removable parts
No car has separate doors/hood/engine/seats; only wheels are real sub-nodes. Other parts = separate debris props spawned on removal (swap, not detach).
| Part | ID | Path | Size m |
|---|---|---|---|
| Wheel (from car node) / loose wheel | `car-kit/wheel-default` | `KC/wheel-default.glb` | 0.6 × 0.8 × 0.8 |
| Tire | `car-kit/debris-tire` | `KC/debris-tire.glb` | 0.5 × 0.8 × 0.8 |
| Door | `car-kit/debris-door` | `KC/debris-door.glb` | 0.3 × 1.3 × 1.1 |
| Bumper | `car-kit/debris-bumper` | `KC/debris-bumper.glb` | 1.8 × 0.6 × 0.6 |
| Engine/drivetrain (stand-in) | `car-kit/debris-drivetrain` | `KC/debris-drivetrain.glb` | 1.7 × 0.4 × 2.7 |

All k = 1.4, single node, no animations, atlas variant `scrap-neutral`.

## 3. Press (missing — temporary composite)
| Role | ID | Path | k | Size m | Components |
|---|---|---|---|---|---|
| Press bed | `factory-kit/machine-bed` | `KF/machine-bed.glb` | 1.5 | 3.5 × 1.9 × 3.5 | none |
| Ram | `factory-kit/piston-square` | `KF/piston-square.glb` | 1.5 | 1.5 × 1.5 × 1.5 | `top`, `arm`; animations `toggle-on`, `toggle-off`, `toggle` |
Bed is smaller than a car (3.5 m vs 3.6–3.8 m) → needs a per-model override or a different layout; the ram is far too small for a car press. Acceptable only as a placeholder to validate the loop.

## 4. Storage
| Role | ID | Path | k | Size m |
|---|---|---|---|---|
| Scrap bin / skip | `construction-pack/skip` | `AC/Skip.fbx` | 0.0065 | 3.8 × 1.6 × 1.9 (material `Orange`) |
| Parts storage | `city-kit-industrial/shipping-container-a` | `KI/shipping-container-a.glb` | 7.2 | 2.7 × 2.5 × 5.9 (variant `scrap-container-grey`) |
| Pallet for parts | `construction-pack/pallet` | `AC/Pallet.fbx` | fit 0.00502 | 1.2 × 0.2 × 1.2 |

## 5. Sale point
| Role | ID | Path | k | Size m |
|---|---|---|---|---|
| Office / buyer cabin | `construction-pack/container` | `AC/Container.fbx` | 0.0065 | 4.6 × 2.1 × 1.9 (materials `Red`, `White`) |
| Sale terminal | `factory-kit/screen-panel-small` | `KF/screen-panel-small.glb` | 1.5 | 0.9 × 1.5 × 1.0 |
| Buyer truck (static, leaves with goods) | `car-kit/truck-flat` | `KC/truck-flat.glb` | 1.4 | 2.1 × 1.8 × 3.8; `body` + 4 wheels |

## 6. First automation
| Role | ID | Path | k | Size m | Components |
|---|---|---|---|---|---|
| Conveyor straight | `factory-kit/conveyor-long` | `KF/conveyor-long.glb` | 1.5 | 3.0 × 0.6 × 1.5 | none (belt motion = UV/shader, not in model) |
| Conveyor corner | `factory-kit/conveyor-corner` | `KF/conveyor-corner.glb` | 1.5 | 1.5 × 0.7 × 1.5 | none |
| Feed hopper | `factory-kit/hopper-square` | `KF/hopper-square.glb` | 1.5 | 1.7 × 1.5 × 1.7 | none (variant `scrap-orange`) |
| Control | `factory-kit/lever-single` | `KF/lever-single.glb` | 1.5 | 0.8 × 0.7 × 0.5 | `handle`; `toggle-on/off`, `toggle` |
| Magnet crane (overhead) | `factory-kit/crane` + `factory-kit/crane-lift` | `KF/crane.glb`, `KF/crane-lift.glb` | 1.5 | 2.9 × 5.3 × 5.5; lift 1.1 × 3.8 × 1.1 | crane: `arm`; lift: `chain`, `magnet` (no animations) |

## 7. Yard dressing (minimal)
`construction-pack/fence-b` (`AC/Fence B.fbx`, 2.5 m panel, 1.8 m high), `construction-pack/fence-gate` (`AC/Fence Gate .fbx` — note trailing space in file name), `factory-kit/warning-orange` (`KF/warning-orange.glb`, 1.9 m), `factory-kit/top-large` (`KF/top-large.glb`, 3 × 3 m floor tile).

## Missing critical models and temporary substitutes
| Needed | Available? | Temporary substitute |
|---|---|---|
| Car press / baler | **No** | `machine-bed` + `piston-square` (§3), undersized |
| Tow truck / car carrier | **No** | `car-kit/delivery-flat` (`KC/delivery-flat.glb`, k 1.8, 2.7 × 2.4 × 5.9, flat bed, `body` + 4 wheels) — car must be placed on the bed in code |
| Mobile magnet crane / grapple loader | **No** (only overhead gantry crane with magnet, §6) | overhead `crane` + `crane-lift`; or `car-kit/tractor-shovel` (`shovel` node) as a loader |
| Scrap metal pile / crushed car bale | **No** | `car-kit/debris-plate-a/b` (`KC/debris-plate-a.glb`, `-b.glb`, 1.3 × 0.1–0.3 × 1.3), `construction-pack/steel-b` (`AC/Steel B.fbx`, beam stack 4.2 × 1.1 × 3.5); a bale could be a scaled `factory-kit/box-large` (`KF/box-large.glb`) — placeholder only |
| Separable car body parts (doors, hood, engine) | **No** | debris props swapped in on removal (§2) |
| Weighbridge / scales | **No** | none — `top-large` floor tile as a marked zone |

## Dependencies (not done in this task)
- Phase 1.1 (scale + atlas recolor) is implemented but **awaiting developer review** (`npm run verify -- --shots`).
- Press composite needs a size decision (override in `MODEL_OVERRIDES` or new layout).
- Anker named materials (`Orange`, `Red`, `Blue`) are not harmonized with the palette (ROADMAP known issue) — affects skip, office, pallet.
- Provenance verification for all packs (`ASSET_CREDITS.md`), before any production copy.
- Missing models above: developer decision — new human-made pack (license + authorship check) or keep placeholders for loop validation.

## Task 005 — desert junkyard additions (2026-12-01, candidates only)
Downloaded originals; since Task 006 a few are used in the internal prototype (`ASSET_CREDITS.md` § Production usage) and the Nature Kit is in `asset-manifest.json`. Provenance/status: `ASSET_CREDITS.md` § Task 005. `NK` = `asset-library/kenney_nature-kit_2.1/Models/GLTF format/`.

| Need | Asset | Local path | Limitations |
|---|---|---|---|
| Sand ground | Poly Haven Red Sand 1K (diff, rough, nor_gl) | `asset-library/polyhaven_red_sand/` | Photoreal, 3 × 3 m real-world tile — needs tiling/tint to fit stylized palette; tyre-track detail may repeat visibly; 1K only |
| Rust / painted metal | Poly Haven Rusty Metal 02 1K | `asset-library/polyhaven_rusty_metal_02/` | 1 × 1 m flat sheet; photoreal vs. Kenney flat atlas style — use as detail/overlay, not full-surface; no metalness map downloaded |
| Rocks | `rock_large{A–F}`, `rock_small{A–I}`, `rock_tall{A–J}`, `stone_*` variants | `NK/rock_*.glb`, `NK/stone_*.glb` | Untextured named-color materials (`stone`, `stoneDark`) — recolor via material, not atlas; scale not normalized yet |
| Dry vegetation | `cactus_short`, `cactus_tall`, `plant_bushSmall`, `grass`, `stump_old*`, `log` | `NK/<name>.glb` | No dry/dead variants: foliage is green (`leafsGreen`, `grass`) → needs material tint toward palette vegetation `#799653`/dry tones |
| Forklift | — (KolosStudios, Poly Pizza) | not downloaded | CAPTCHA-gated download; CC BY 3.0 attribution; author unverified → quarantined |

Missing: rusty_metal_06 (Poly Haven vault, Patreon early access). No new pack sources were substituted.
