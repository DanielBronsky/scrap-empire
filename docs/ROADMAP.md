# Roadmap

| # | Phase | Scope | Status |
|---|---|---|---|
| 0 | Foundation | Inspect repo, requirements, asset policy, architecture, docs, inspect assets | **Done 2026-12-01** |
| 1 | Asset Lab | Manifest, viewer, materials, lighting, camera, scale + palette normalization (1.1), choose initial production assets | **In progress** (1.1 done, review pending) |
| 2 | Core prototype | Small yard, one vehicle, delivery, inspection, removable parts, part sales, hydraulic press, destruction animation, basic economy, one meaningful upgrade, basic save, basic analytics | **2.0 done 2026-12-01** (internal, awaiting review); visual passes 006–008 done (008 finished in 012); camera/mobile framing 013 done (headless only) |
| 3 | Validation | Real players; measure first interaction/reward/session; find repetition; improve feedback, progression, usability; fix critical bugs | — |
| 4 | Automation | Employees, mechanical equipment, conveyors, sorting, automated production, strategic decisions | — |
| 5 | Content | Only after core loop shows engagement: vehicles, equipment, resources, areas, contracts, smelting, manufacturing, long-term progression | — |
| 6 | Publishing prep | Platform integrations, ads, perf, mobile + save testing, polish, license verification, RC | — |
| 7 | Launch & iterate | Publish only when quality met; monitor analytics/retention; iterate; paid traffic only after validated engagement | — |

## Task status (single source of truth — other docs link here; updated task 011, 2026-12-01)
| Task | Status |
|---|---|
| 001–007 | **done** per their session reports (sections below); 001/003/004 still await developer review/playtest |
| 008 yard composition | **done in task 012** (technical criteria met; developer visual review pending) |
| 012 finish yard composition | **done** (accepted as the working composition in 013) |
| 013 camera framing + mobile playability | **done** 2026-12-01 in headless Chrome only (section below); real-device playtest not done |
| 009 loading/SDK/analytics audit | **audit done** per report (docs only); doc section lost in a parallel overwrite, **restored in 011** from report + other docs; lost details not re-invented |
| 010 platform advertising audit | **audit done** per report (docs only); results intact |
| 011 state reconciliation | done (docs only) |
| Startup optimisation, platform layer/mock, SDK/ads, real-device testing | **not started** — separate stages, `LOADING_AND_PLATFORM_SDK.md` §10; each needs its own task + approval |

## Phase 1 status (2026-12-01, runtime-checked in headless Chrome)
- Done: manifest with 15 categories + tags (397 models: 309 GLB, 88 FBX; 6 packs); Asset Lab (browser, search, categories, format filter, cameras incl. iso, grid/ground, lights/shadows, hierarchy, animations, material edit/reset with per-material limits, atlas variations, visual presets); reusable material library + Original/Styled comparison; 3 lighting presets; demo junkyard (41 models, 86 instances, fixed iso camera); lab split from future game build; console clean of our errors; disposal verified (renderer memory returns to baseline).
- Shortlist proposal: `docs/ASSET_SHORTLIST.md` (task 002) — awaiting developer approval; missing: press, tow truck, mobile magnet crane, scrap bale/pile (placeholders listed).

## Phase 1.1 status (2026-12-01, task `tasks/001-asset-normalization.md`) — done, awaiting developer review
- Done: world scale metadata (1 u = 1 m) for all 397 models + measured dimensions; 9 derived Kenney atlases (deterministic, documented); lab: metres/source units, original vs normalized size, override preview, 1.75 m human, palette variants (styled only), reset; demo yard rebuilt on metadata scale with zones/markings; Daylight/Premium tuned; deterministic yard camera (tab = URL = reload, re-fit on resize); provenance doc update + page captures; `npm run verify` (30 checks) + `--shots`.
- Known issues / open: provenance items need developer verification (see `ASSET_CREDITS.md`); Anker named-material colors (blue barrels/toilet) not harmonized; Kenney cars are chunkier than Quaternius at any uniform scale (heights differ ~40 %); each GLB uploads its own atlas copy (fine for lab, fix in game); headless checks don't measure GPU/mobile performance; tower crane removed from the yard (see `DECISIONS.md`).

## Phase 2.0 status (2026-12-01, task `tasks/003-core-gameplay-prototype.md`) — done, awaiting developer playtest
- Done: separate game entry (`game.html`, `vite.game.config.ts` → `dist-game/`, `src/game/`) reusing lab loading/scale/atlas/materials/lighting/iso framing; loop receive car → tap 4 wheels (mouse/touch) → body into primitive press → crush → metal bale → sell at terminal → buy "Пневмогайковёрт" (auto wheel removal, $150 ≈ after 2 cars); balance in `src/game/config.ts`; hints + floating arrow; save (`src/services/save/`: versioned envelope + checksum, validated backup, save after every action + on hide, mid-crush rollback, tx-id idempotency); local analytics (`src/services/analytics/`, localStorage ring buffer, active-session heartbeats); `npm run verify:game` (34 checks) + screenshot `artifacts/visual-review/phase-2.0/`.
- Known issues / open: assets are unverified candidates (internal only, see `ASSET_CREDITS.md`); visual review + final asset approval not done; press/bale/arrow are temporary primitives; doors/hood excluded; corrupted main save restores the backup = one action older; game imports lab modules from `src/asset-lab/` (move to a shared folder when the lab is retired); bundle 1.29 MB (three + R3F + FBX loader), each GLB loads its own atlas; headless checks don't measure real GPU/mobile; no unit-test framework (logic tested in browser).

## Phase 2.0 playtest readiness (2026-12-01, task `tasks/004-playtest-readiness.md`) — done, real devices NOT tested
- Done: feedback toasts for crush result, upgrade effect and taps that can't act yet (wheels still on, nothing to sell, car still driving, upgrade unaffordable → effect + missing $); upgrade button tappable on touch while unaffordable; toasts wrap on phones; `?test` panel (run metrics, anonymised JSON export, confirmed reset of save + backup with new run id); `npm run game:lan`; `docs/PLAYTEST.md`; verify:game 48 checks. Balance unchanged.
- Open: real desktop + phone playtest per `docs/PLAYTEST.md` (only LAN URL reachability from the dev machine was checked); metric definitions.

## Free asset acquisition (2026-12-01, task `tasks/005-free-asset-acquisition.md`) — downloaded, not approved
- Added to `asset-library/`: `polyhaven_red_sand`, `polyhaven_rusty_metal_02` (1K JPG diff/rough/nor_gl), `kenney_nature-kit_2.1` (full archive). Not in any build; details `ASSET_CREDITS.md` § Task 005, `ASSET_SHORTLIST.md` § Task 005.
- Open: rusty_metal_06 is a Poly Haven vault asset (Patreon early access) — skipped; Forklift (poly.pizza/m/DTQBuenKJY) download is CAPTCHA-gated and authorship unverified — manual download + provenance check by the developer; manifest rebuild and the verify-lab integrity check — resolved in Task 006.

## Desert junkyard visual pass (2026-12-01, task `tasks/006-desert-yard-visual-pass.md`) — done, internal prototype only
- Done: default look `desert` (warm `red_sand` ground with deterministic patches, packed-earth pad, dusty road, warm high sun from back-left, sand background); local rust wear (`rusty_metal_02`, world-space shader mask) on skip, fence, press bed/plate/columns, terminal — car untouched; rust-textured bales; inert decor (4 Nature Kit stones, dry-tinted grass tufts, Car Kit tyre/bumper/door debris, tyre stacks). `?look=classic` = Phase 2.0 look (URL only, save untouched). Derived 512² textures (`npm run textures`); Nature Kit indexed in the manifest (7 libraries, `nature-kit` scale 2.5); `verify-lab` pins approved untracked packs by content fingerprint (`scripts/verify/approved-packs.json`). Build 1 637 656 → 2 052 356 B. Screenshots `artifacts/visual-review/phase-2.1/{before,after}.png`.
- Open / known: no garage/building in the game yet (nothing to wear there); no car-body wear (left for a later task); sand repeat/normal detail is subtle; fence is chain-link (reference has wooden/corrugated fences — no such model in the packs); the `debris-door` decor is red/white (atlas colours); `derive-textures` needs macOS `sips`; approved-pack fingerprints must be re-pinned (or the packs committed) after any intentional change; visual-only, real-device FPS not measured.

## Vehicle condition (2026-12-01, task `tasks/007-vehicle-condition.md`) — done, internal prototype only
- Done: 3 whole-car conditions — faded / dirty / rusty (`src/game/scene/carCondition.ts`), picked by FNV-1a of the persisted car id (no save/economy change, reproduced after reload). One shared shader material per condition on the `body` mesh only; mask per Kenney atlas cell (paint r1c13, trim r2c7/r2c13, dust on r2c5; glass r3c1, lights r3c3/r3c5 and wheels untouched); `rusty_metal_02` patterns in body object space (stable while moving/lowered/squashed). `?look=classic` keeps the Phase 2.0 car. `verify:game` checks id→condition + reload; `--compare` saves `artifacts/visual-review/phase-2.0/vehicle-condition-faded-dirty-rusty.png`. JS +4 KB.
- Open / known: one car model and one paint colour (red sedan) — variety of body colours needs other models/atlas cells; wear is a texture-pattern overlay, not geometric damage; tuned only in headless SwiftShader — check on a real GPU.

## Yard composition (tasks `008-yard-composition.md` → finished in `012-finish-yard-composition.md`, 2026-12-01) — done, internal prototype only
- Done: `src/game/scene/yard.ts` + `World.composeYard` (desert look only, `?look=classic` unchanged): workshop `building-h` (×0.55, door to the pad) behind the fence at the left, packed-earth storage lot + spur from the road, 6 stored cars (5 Car Kit models + sedan, 4 wheelless) with a shared dust tint + existing `rusty_metal_02` wear, stack of 3 flattened hulks, 3 scrap piles (door/bumper/tyre/plate/drivetrain, deterministic support by bounding boxes). All decor inert (no raycast), kept out of the press/terminal/intake/HUD area; 4 Task 006 decor items moved/removed to make room. Unused `shipping-container-a` removed from the load list (22 → 21 models; original file untouched).
- Checks (headless Chrome/SwiftShader, not a real device): `typecheck` ✓, `verify:game` 53/53 ✓ incl. new "decor never takes a tap" (46 decor roots probed) and portrait 390×844 buttons/targets. Build 3 178 152 → 3 128 296 B (−50 KB, container removed); JS 1 310 389 → 1 312 471 B (362 KB gzip). One frame desktop 1280×800: meshes 72 → 101, draw calls (incl. shadows) 131 → 186, triangles 52 760 → 76 718. Shots: `artifacts/visual-review/task-012/{before,after}-{desktop,mobile}.png` + stats JSON (before = 008 shots, same state/camera/resolution).
- Open / known: developer visual review; ~~garage roof partly under the top HUD bar on 1280×800~~ (fixed in 013); stored cars keep Kenney atlas colours (muted, not recoloured); no instancing (different models, +55 draw calls — measure on a real phone before optimising); real-device FPS not measured.

## Camera framing + mobile playability (task `013-mobile-camera-and-controls.md`, 2026-12-01) — done, headless only
- Done: `src/game/scene/camera.ts` — fixed ortho iso camera framed into the canvas area between the HUD top panel/notices and the buttons (measured from the DOM every frame); zones = exact screen silhouettes of intake/pallet/press/skip/terminal (+ workshop on desktop when it keeps ≥ 80 % scale). Portrait: if the overview is < 34 px/m, the frame follows the loop stage (intake → intake+press → press+skip → skip+terminal), eased, held while any pointer is down. Phone landscape (height < 500): compact top panel, buttons as a right column. Picking: one native pointer-down handler; wheels in screen space (radius ≥ 22 px, nearest centre wins), else raycast; decor inert. Resize/rotation snaps the frame only (state, save, animations untouched). `LAYOUT.frame` removed.
- Measured (headless): desktop 1280×800 40.7 px/m, wheel target Ø61 px, nearest centres 40 px (mouse); portrait 390×844 wheel stage 57.3 px/m, Ø86 px, 56 px apart; landscape 844×390 overview 26.5 px/m, Ø44 px but centres 26 px apart (overview required → overlapping targets resolved by nearest centre). `verify:game` 61/61 (8 new: full cycle mouse+touch × 3 viewports, nothing under HUD, overlap tap, held touch, rotation mid-drive/mid-crush). Shots: `artifacts/visual-review/task-013/{desktop,portrait,landscape}.png` + `targets.json` (`npm run verify:game -- --shots-013`).
- Open / known: not tested on a real phone (safe-area insets, real touch accuracy, FPS); landscape wheel spacing < 44 px; portrait idle (no car, nothing to sell) stays on the small overview (only the HUD button is needed then).

## Loading / SDK / analytics audit (2026-12-01, task `tasks/009-loading-sdk-analytics-audit.md`) — audit done, docs only
- Results: `LOADING_AND_PLATFORM_SDK.md` §2 Playgama definitions (support statement), §3 startup chain, §4 historical measurements, §5 bottlenecks + target sequence; launch funnel, common fields and internal metric definitions in `ANALYTICS.md`. The original 009 text of `LOADING_AND_PLATFORM_SDK.md` was overwritten by task 010 and restored in task 011 (see the file's provenance note). No code changed.
- Historical measurements (one run each, headless Chrome/SwiftShader, build incl. unfinished 008 changes; not re-measured, not guaranteed): JS 1.31 MB / 360 KB gzip; 46 requests ≈ 2.37 MB before first frame; 0.86 s cold / 0.31 s warm; 12.4 s (JS compressed) / 16.9 s (uncompressed) in emulated 4G 1.6 Mbit/s, 150 ms, CPU ×4; `colormap.png` fetched 14×. **Real devices and hosting not tested.**

## Platform advertising audit (2026-12-01, task `tasks/010-platform-advertising-audit.md`) — audit done, docs only, nothing implemented
- Results: `LOADING_AND_PLATFORM_SDK.md` §6–9 (service gaps, PlatformService contract + independent adapters, capability flags, lifecycle, GameMonetize facts from README/blog read 2026-12-01); `ADVERTISING.md` (single-flight ad state machine, pause/mute by reasons, attempt/start/completion timestamps, start/safety timeouts, late-callback handling, start gate, Bumper Logic 6 problems → protection/test, natural placements, per-platform policy, test matrix); sdk/ad events + metrics in `ANALYTICS.md`.
- Unverified: Playgama + CrazyGames official docs not read (all capabilities "unverified"); GameMonetize no-fill/adblock behaviour, rewarded, cooldown values undocumented; cooldowns/timeouts and Bumper Logic remarks are hypotheses/history, not rules for all platforms; test matrix designed, not executed. Its stages 1–5 are merged into `LOADING_AND_PLATFORM_SDK.md` §10.

## Next step (one; needs approval)
Developer visual review of the yard composition + task 013 shots; then a real mobile playtest and the loading baseline below (separate tasks).

Then, in order (`LOADING_AND_PLATFORM_SDK.md` §10): reproducible loading baseline + real playtest (`PLAYTEST.md`) → minimal startup optimisation (loader, critical assets, exact readiness without false first actions; bundle split / texture reuse only per measurements) → gameplay evaluation and mechanics expansion → platform layer/mock, then SDK/ads, each after separate approval. Exact SDK contracts are verified against official docs before integration.

## Open blockers
- No reproducible loading baseline; real devices / hosting / platform iframe never tested.
- No real playtest yet (desktop + phone); visual reviews of 001/006/007 pending.
- Provenance items in `ASSET_CREDITS.md` open — all assets internal-only.
- Playgama / CrazyGames official SDK docs unread; first platform not chosen.
- Platform layer / ads design (DECISIONS 009+010 entry) awaits developer approval.
