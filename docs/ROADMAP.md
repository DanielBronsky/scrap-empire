# Roadmap

| # | Phase | Scope | Status |
|---|---|---|---|
| 0 | Foundation | Inspect repo, requirements, asset policy, architecture, docs, inspect assets | **Done 2026-12-01** |
| 1 | Asset Lab | Manifest, viewer, materials, lighting, camera, scale + palette normalization (1.1), choose initial production assets | **In progress** (1.1 done, review pending) |
| 2 | Core prototype | Small yard, one vehicle, delivery, inspection, removable parts, part sales, hydraulic press, destruction animation, basic economy, one meaningful upgrade, basic save, basic analytics | **2.0 done 2026-12-01** (internal, awaiting review) |
| 3 | Validation | Real players; measure first interaction/reward/session; find repetition; improve feedback, progression, usability; fix critical bugs | — |
| 4 | Automation | Employees, mechanical equipment, conveyors, sorting, automated production, strategic decisions | — |
| 5 | Content | Only after core loop shows engagement: vehicles, equipment, resources, areas, contracts, smelting, manufacturing, long-term progression | — |
| 6 | Publishing prep | Platform integrations, ads, perf, mobile + save testing, polish, license verification, RC | — |
| 7 | Launch & iterate | Publish only when quality met; monitor analytics/retention; iterate; paid traffic only after validated engagement | — |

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

## Next smallest task (needs approval)
Developer playtest of `npm run game` (desktop + real phone) and review of the screenshot; close provenance items in `ASSET_CREDITS.md`; then Phase 3 validation planning (metric definitions) — do not add content before that.
