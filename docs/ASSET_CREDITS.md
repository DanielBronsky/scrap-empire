# Asset credits, licenses and provenance

Policy: only third-party visual/audio assets with **verified human authorship AND verified commercial-use license** (verify both independently — a license doesn't prove human authorship). Uncertain → not in production. Never invent metadata. Original files in `asset-library/` stay unchanged; production includes only used assets. Status values: `verified` / `partially verified` / `unverified`.

Source of local facts: `License.txt` files, our `SOURCE.txt` sidecars (written by us, not part of downloads), `asset-manifest.json`. Recorded 2026-12-01.

## Packs (all downloaded, none yet used in a production game build)

### Kenney — Factory Kit 3.0
- Author: Kenney (kenney.nl) · URL: https://kenney.nl/assets/factory-kit
- License: CC0 · File: `asset-library/kenney_factory-kit_3.0/License.txt` · Commercial: yes · Attribution: not required (appreciated) · Modification/redistribution: CC0, no restrictions
- Pack creation date (License.txt): 01-05-2026 · Formats: GLB, FBX, OBJ · Models: 143
- Human authorship evidence: not recorded · Usage: Asset Lab only · **Status: license verified (local file); authorship unverified**

### Kenney — Car Kit 3.1
- URL: https://kenney.nl/assets/car-kit · License: CC0 · File: `asset-library/kenney_car-kit/License.txt`
- Creation date: 02-04-2026 · Formats: GLB, FBX, OBJ · Models: 50
- Authorship evidence: not recorded · Usage: Asset Lab only · **Status: license verified; authorship unverified**

### Kenney — City Kit Industrial 2.0
- URL: https://kenney.nl/assets/city-kit-industrial · License: CC0 · File: `asset-library/kenney_city-kit-industrial_2.0/License.txt`
- Creation date: 31-08-2026 · Formats: GLB, FBX, OBJ · Models: 37
- Authorship evidence: not recorded · Usage: Asset Lab only · **Status: license verified; authorship unverified**

### Kenney — Building Kit 1.0
- URL: https://kenney.nl/assets/building-kit · License: CC0 · File: `asset-library/kenney_building-kit/License.txt`
- Creation date: 29-03-2025 · Formats: GLB, FBX, OBJ · Models: 79
- Authorship evidence: not recorded · Usage: Asset Lab only · **Status: license verified; authorship unverified**

### Anker's Assets — Low Poly Construction Pack
- URL: https://ankersassets.itch.io/low-poly-construction-pack · Archive: `Low Poly Construction.zip` (itch upload 5273478), downloaded 2026-12-01
- License: CC0 1.0 — **stated on itch.io page only; archive contains no license file** · Sidecar: `asset-library/ankers_construction-pack/SOURCE.txt`
- Authorship evidence: page states "No generative AI was used" (per sidecar; save a page snapshot as evidence) · Publication date: unknown
- Formats: FBX only · Models: 81 · Usage: Asset Lab only · **Status: partially verified**

### Quaternius — LowPoly Cars (Realistic Car Pack, Nov 2018)
- URL used for download: https://quaternius.itch.io/lowpoly-cars (itch upload 1148381), downloaded 2026-12-01. Spec lists https://quaternius.com/packs/cars.html — confirm it's the same pack.
- License: CC0 1.0 · File: `asset-library/quaternius_lowpoly-cars/Realistic Car Pack - Nov 2018/License.txt` · Sidecar: `SOURCE.txt`
- Authorship evidence: page states "No generative AI was used"; publication Nov 2018 (predates modern generative AI)
- Formats: FBX, OBJ (+ .blend) · Models: 7 (Cop SUV is Patreon-only, not included) · Usage: Asset Lab only · **Status: partially verified**

## Inventory (from `asset-manifest.json`, 2026-12-01)
397 unique models. Duplicate formats: every Kenney model exists as GLB + FBX + OBJ (GLB used); Quaternius FBX + OBJ (+ .blend, ignored; FBX used); Anker FBX only. Production/lab builds copy one format per model.

| Pack | Models | Formats | Textures | Materials | Animated | Multi-part | Main categories |
|---|---|---|---|---|---|---|---|
| Kenney Factory Kit 3.0 | 143 | GLB/FBX/OBJ | 1 shared palette atlas + 1 variation | 2 (`colormap`, `material-glass`) | 11 (buttons, levers, pistons, door) | 15 | Factory Equipment 59, Conveyors 38, Buildings 25 |
| Kenney Car Kit 3.1 | 50 | GLB/FBX/OBJ | 1 shared atlas | 1 | 0 | 25 | Vehicle Parts 22, Vehicles 16, Trucks 6, Heavy Machinery 3 |
| Kenney City Kit Industrial 2.0 | 37 | GLB/FBX/OBJ | 1 shared atlas + 3 variations | 2 | 0 | 2 (windmill blades) | Buildings 25, Containers 5, Environment 7 |
| Kenney Building Kit 1.0 | 79 | GLB/FBX/OBJ | 1 shared atlas + 1 variation | 2 (`colormap`, `glass`) | 8 (doors) | 18 | Buildings 69, Environment 10 |
| Anker's Low Poly Construction | 81 | FBX (cm units) | none — named color materials | 15 | 0 | 0 | Tools 18, Construction 18, Resources 16, Containers 15, Fences 7 |
| Quaternius LowPoly Cars | 7 | FBX/OBJ (cm units) | none — named color materials | 14 | 0 | 7 (front wheels separate, back wheels one node) | Vehicles 7 |

Separately accessible vehicle parts: 25 Kenney vehicles (4 wheels each; ambulance + delivery: doors; garbage truck: arm + trash; tractor-shovel: shovel; sedan-sports: spoiler; firetruck/police/tractor-police: grill; karts: character) and 7 Quaternius cars (wheels). No model has separate engine, hood or seats.

## Production usage
None yet. Add a row per asset when it enters the game: asset · pack · local path · project usage · status.
