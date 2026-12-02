# Scene visual QA (task 015, 2026-12-02)

Headless Chrome + SwiftShader, own temp profile, dev server `http://localhost:5174/` (`BASE_URL`). Not a real GPU/phone.
Tool: `scripts/scene-qa.mjs <label> [decor|groups|loop|fill|views]` (dev only; diagnostic renders with a separate
orthographic camera through `__game.world` — the game camera, state and saves are untouched), views in
`scripts/scene-qa.views.json`, contact sheets `scripts/qa-montage.mjs`. Frames: `artifacts/visual-review/task-015/`
(`before-*` = before fixes, `after-*` = after; same state, camera and 1280×800 resolution). Inventory: `*-inventory.json`.

## Object register (74 roots under `World.root` with the full yard + car parked)

| Group | Source | Instances | Status |
|---|---|---|---|
| Sand ground, pad, road, storage lot + spur, intake frame (4 strips) | `World.buildYard`, `yard.ts LOT_PATCHES` | 9 planes | OK: no z-fighting at game/diagnostic angles (y 0 / 0.001 / 0.002 / 0.004) |
| Pallet, skip, terminal | `config.ts LAYOUT` | 3 | OK: ground contact, orientation, wear |
| Fence | `World.ts fence row #0–8` | 9 | OK: continuous row, ground contact |
| Press (primitives) | `press.ts` | 1 group | OK: plate/rod at open/closing/closed, car fits |
| Workshop | `yard.ts GARAGE` (critical) | 1 | OK |
| Tyre stacks | `desert.ts TYRE_STACKS` (critical, car wheel) | 6 tyres | **fixed** D3 |
| Stones / grass / loose debris | `desert.ts DECOR[0–16]` | 17 | 15 OK, **fixed** D1/D2 (stones moved) |
| Stored hulks | `yard.ts STORED_CARS[0–5]` | 6 | **fixed** D4; rest OK (wheelless hulks rest on body) |
| Flattened-hulk stack | `yard.ts BODY_STACK` | 3 | **fixed** D5 (rests on real roof contact) |
| Scrap piles | `yard.ts SCRAP_PILES[0–2]` | 13 pieces | **fixed** D1/D2/D5/D6 (grass inside pile 0 is intended) |
| Active car, 4 wheel hit spheres + rings, arrow | `World.createCar/hits/arrow` | dynamic | OK at arriving / parked / flight / lowered / to-press / crushing |
| Loose wheels on pallet, bales in skip | `World.wheelSlot/baleSlot` | 0–12 each | OK at 0, 4/6, 12/12, 20/20 (capped at 12); 2nd wheel column stands on the ground beside the pallet (by design, ~2 cm edge contact) |
| HUD | `ui/Hud.tsx` | — | OK at 1280×800, 390×844, 844×390 |

## Deferred decor (task 014) — before / after
- Before decor: 34 roots; after: 74 (46 decor-flagged). Fresh and parked states captured with decor requests held (CDP Fetch).
- Camera: target/zoom step 0 while decor arrives in all three viewports; zone rects and wheel tap targets identical
  before/after; a real tap on a wheel after decor works; `decorProbe` (verify) — no tap hits decor.
- Decor pixels inside active-zone rects (diagnostic): intake ~21–24 %, press ~9 % — all **behind** the targets (fence, tyre stacks,
  hulks seen through the press frame); nothing in front of the car, pallet, skip, terminal. Some debris sits under the HUD
  buttons at the bottom edge (desktop/landscape) — inert, cosmetic.

## Defects found and fixed (all placement only)
| ID | Object | Seen at | Severity | Cause → fix |
|---|---|---|---|---|
| D1 | `SCRAP_PILES[2].pieces[3]` bumper ↔ `DECOR[4]` stoneLargeB | close-up, low/top | medium | bumper cut ~0.5 m into the rock → stone (−13.6, 4.6) → (−14.9, 4.4) |
| D2 | `SCRAP_PILES[1]` door/bumper ↔ `DECOR[8]` stoneLargeD | close-up, top/low −X | medium | pieces cut into the rock → stone (15.2, 1.2) → (15.4, 2.3) |
| D3 | `TYRE_STACKS[2]` ↔ `STORED_CARS[0]` SUV | close-up, top | low | tyre half inside the hulk side → (−2.1, −5.9) → (−1.1, −6.1) |
| D4 | `STORED_CARS[1]` hatch ↔ `STORED_CARS[0]` SUV | close-up, top/low | low | SUV spare wheel cut into the hatch rear → (−4.2, −9.8) → (−4.5, −10.1) |
| D5 | all scrap pieces + hulk stack | developer review of game-angle crops | **high** | `settle()` rested pieces on the *AABB top* of earlier pieces: thin axles/bumpers held tyres, a drivetrain and bumpers 0.3–0.4 m in the air, shadows detached. First pass wrongly marked piles OK. → `yard.ts rest()`: drop until the real mesh touches the ground or an earlier piece (vertex rays both ways); used for piles and the hulk stack |
| D6 | `SCRAP_PILES[0].tire`, `[1].bumper`, `[1].drivetrain`, `[2].tire`, `[2].bumper` | game iso + side | medium | after D5 they balanced on an edge with one end in the air → tyres centred on flat door/plate, long pieces moved to the ground beside the pile (`yard.ts` table) |
Re-checked: `rest-group-pilesGame.png` (game iso + side per pile), `after-group-suspects.png`, `after-group-hJunction.png`, `compare-desktop-postdecor.png` (composition unchanged).

## Not checked / limits
- Settling has no tilt: a piece keeps its authored rotation and rests on its first contact, so piles are composed by hand to give full support.
- Real GPU, real phones, real orientation events (only viewport resize); shadow-acne / precision on mobile GPUs.
- Per-instance UV inspection only by eye on atlas models (no UV debug view); no shadow on/off toggle was needed.
- `?look=classic` scene not re-audited (comparison mode only).
- The stand-up loose tyre `DECOR[11]` is left as is (plausible dumped tyre).
- Headless Chrome sometimes stops responding during a long series of diagnostic renders (same SwiftShader issue as task 014):
  run fewer groups per call (`GROUPS=a,b`).
