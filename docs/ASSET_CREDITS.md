# Asset credits, licenses and provenance

Policy: only third-party visual/audio assets with **verified human authorship AND verified commercial-use license** (verify both independently — a license doesn't prove human authorship). Uncertain → not in production. Never invent metadata. Original files in `asset-library/` stay unchanged; production includes only used assets. Status values: `verified` / `partially verified` / `unverified`.

Source of local facts: `License.txt` files, our `SOURCE.txt` sidecars (written by us, not part of downloads), `asset-manifest.json`, raw page captures in `docs/provenance/` (automated, unverified). Recorded 2026-12-01, updated Phase 1.1.

**No pack is approved for production yet.** Every pack below still has at least one item marked *needs developer verification*.

## Packs (all downloaded, none yet used in a production game build)

### Kenney — Factory Kit 3.0
- Author: Kenney (kenney.nl) · URL: https://kenney.nl/assets/factory-kit
- License: CC0 · File: `asset-library/kenney_factory-kit_3.0/License.txt` · Commercial: yes · Attribution: not required (appreciated) · Modification/redistribution: CC0, no restrictions
- Pack creation date (License.txt): 01-05-2026 · Formats: GLB, FBX, OBJ · Models: 143 · Download source: kenney.nl (per pack folder name; download URL/date not recorded)
- Authorship evidence: publisher statements captured automatically 2026-12-01 (Steam All-in-1 "Everything hand-made, absolutely no generative AI involved"; itch car-kit "No generative AI was used") — see § Source check; needs developer browser confirmation + snapshot.
- Derived: `derived-assets/kenney_factory-kit_3.0/colormap.scrap-{yellow,orange,steel}.png` (see Derived assets)
- Usage: Asset Lab + demo yard only · **Status: license verified; authorship partially verified (author statement, not audited)**

### Kenney — Car Kit 3.1
- URL: https://kenney.nl/assets/car-kit · License: CC0 · File: `asset-library/kenney_car-kit/License.txt`
- Creation date: 02-04-2026 · Formats: GLB, FBX, OBJ · Models: 50
- Authorship evidence: publisher statements captured automatically 2026-12-01 (Steam All-in-1 "Everything hand-made, absolutely no generative AI involved"; itch car-kit "No generative AI was used") — see § Source check; needs developer browser confirmation + snapshot.
- Derived: `derived-assets/kenney_car-kit/colormap.scrap-neutral.png`
- Usage: Asset Lab + demo yard only · **Status: license verified; authorship partially verified (author statement, not audited)**

### Kenney — City Kit Industrial 2.0
- URL: https://kenney.nl/assets/city-kit-industrial · License: CC0 · File: `asset-library/kenney_city-kit-industrial_2.0/License.txt`
- Creation date: 31-08-2026 · Formats: GLB, FBX, OBJ · Models: 37
- Authorship evidence: publisher statements captured automatically 2026-12-01 (Steam All-in-1 "Everything hand-made, absolutely no generative AI involved"; itch car-kit "No generative AI was used") — see § Source check; needs developer browser confirmation + snapshot.
- Derived: `derived-assets/kenney_city-kit-industrial_2.0/colormap.scrap-{steel,concrete,container-grey,container-rust}.png`
- Usage: Asset Lab + demo yard only · **Status: license verified; authorship partially verified (author statement, not audited)**

### Kenney — Building Kit 1.0
- URL: https://kenney.nl/assets/building-kit · License: CC0 · File: `asset-library/kenney_building-kit/License.txt`
- Creation date: 29-03-2025 · Formats: GLB, FBX, OBJ · Models: 79
- Authorship evidence: publisher statements captured automatically 2026-12-01 (Steam All-in-1 "Everything hand-made, absolutely no generative AI involved"; itch car-kit "No generative AI was used") — see § Source check; needs developer browser confirmation + snapshot.
- Derived: `derived-assets/kenney_building-kit/colormap.scrap-neutral.png`
- Usage: Asset Lab only · **Status: license verified; authorship partially verified (author statement, not audited)**

### Anker's Assets — Low Poly Construction Pack
- URL: https://ankersassets.itch.io/low-poly-construction-pack · Archive: `Low Poly Construction.zip` (itch upload 5273478), downloaded 2026-12-01
- License: CC0 1.0 — **stated on itch.io page only; archive contains no license file** · Sidecar: `asset-library/ankers_construction-pack/SOURCE.txt`
- Evidence capture: `docs/provenance/2026-12-01_itch_ankersassets_low-poly-construction-pack.html` (license field CC0 1.0; Content field "No generative AI was used"). Automated capture — **needs developer verification** in a browser + archived snapshot. Publication date: unknown
- Formats: FBX only (cm) · Models: 81 · Usage: Asset Lab + demo yard only · **Status: partially verified**

### Quaternius — LowPoly Cars (Realistic Car Pack, Nov 2018)
- Author URL: https://quaternius.com (spec lists https://quaternius.com/packs/cars.html) · Actual download: https://quaternius.itch.io/lowpoly-cars (itch upload 1148381), 2026-12-01. **Same pack? Needs developer verification** — the itch capture has no link to quaternius.com.
- License: CC0 1.0 · File: `asset-library/quaternius_lowpoly-cars/Realistic Car Pack - Nov 2018/License.txt` · Sidecar: `SOURCE.txt`
- Evidence capture: `docs/provenance/2026-12-01_itch_quaternius_lowpoly-cars.html` (Content field "No generative AI was used"), `docs/provenance/2026-12-01_opengameart_lowpoly-cars.html` (secondary, CC0 tags). Pack dated Nov 2018 (predates modern generative 3D). Automated captures — **needs developer verification**.
- Formats: FBX, OBJ (+ .blend) · Models: 7 (Cop SUV is Patreon-only, not included) · Usage: Asset Lab + demo yard only · **Status: partially verified**

## Task 005 — free desert/junkyard candidates (downloaded 2026-12-01; partly used in the internal prototype since Task 006, see § Production usage)
Fetched automatically (plain HTTP, generic User-Agent); evidence in `docs/provenance/2026-12-01_{polyhaven,kenney_nature-kit,polypizza}_*` (see its README). Each folder has our `SOURCE.txt` sidecar. Nature Kit indexed in `asset-manifest.json` since Task 006 (Poly Haven folders hold no models → skipped).

### Poly Haven — Red Sand (texture)
- Author: Rohit Seervi (API `authors`, donated asset) · Published 2023-10-26 · URL: https://polyhaven.com/a/red_sand · API files_hash `c78965fe…`
- License: CC0 1.0 per https://polyhaven.com/license (Poly Haven ships no license file → sidecar `asset-library/polyhaven_red_sand/SOURCE.txt`) · Commercial: yes · Attribution: not required
- Files (1024², JPG, MD5 = API), SHA-256: `red_sand_diff_1k.jpg` 506972 B `bac024c281b5a03f95bd22c89207d188fa62a41ed22e8615535f0e1ce5885fbc`; `red_sand_rough_1k.jpg` 510252 B `00daa43633a790fae4b33ca8c2b845843bb4d08a255733fb094b2f83dc56e762`; `red_sand_nor_gl_1k.jpg` 1142017 B `b94d696ead345a8be6286a6597ba6ca1b75c549f466ece4211f2d6306569f9e3`
- Authorship evidence: polyhaven.com/faq "All of our assets are made by humans … we do not use any generative AI"; textures via photogrammetry/photometric stereo. Platform statement, not per-asset audit.
- **Status: license verified; authorship partially verified (publisher statement)**

### Poly Haven — Rusty Metal 02 (texture)
- Author: Rob Tuytel · Published 2018-11-13 · URL: https://polyhaven.com/a/rusty_metal_02 · API files_hash `2595fd56…`
- License: CC0 1.0 (as above) · Sidecar `asset-library/polyhaven_rusty_metal_02/SOURCE.txt`
- Files (1024², JPG, MD5 = API), SHA-256: `rusty_metal_02_diff_1k.jpg` 564932 B `adaf094391518b6afe787a123942110aa88ef521c844f970b124420f5ed5d3d9`; `rusty_metal_02_rough_1k.jpg` 135023 B `178deb5896232f0498555676e55a3be1d6d197e2211d8d17cb8386a868bfd54a`; `rusty_metal_02_nor_gl_1k.jpg` 403156 B `995197a62cac6fbb000e6e6591a3330a3b77ef069c4ac58f505b586b9bdbd97b`
- Authorship evidence: Poly Haven FAQ statement (as above); 2018 publication predates mainstream generative texture tools.
- **Status: license verified; authorship partially verified (publisher statement)**

### Poly Haven — Rusty Metal 06 — **skipped**
API `vault: "upcoming"`, `date_published` = year 3000; page: "Vaulted Asset … part of an upcoming vault … Patreon-goal to release it free". Not freely downloadable now (Patreon early access) → not downloaded.

### Kenney — Nature Kit 2.1
- Author: Kenney · URL: https://kenney.nl/assets/nature-kit ("CC0 License · 330 assets · Released April 29, 2020")
- License: CC0 · File: `asset-library/kenney_nature-kit_2.1/License.txt` ("Nature Kit (2.1)", created 29-04-2020) · Commercial: yes · Attribution: not required
- Archive `kenney_nature-kit.zip` 10537521 B, SHA-256 `fa7974a0d342bfe63c38664ba9f8ec1a4aab8ea25f099bdc56870e33588c4d9d`, via the page's public "Continue without donating" link; extracted unchanged (3618 files, 36 MB), zip not kept. Sidecar `SOURCE.txt`.
- Formats: GLB (329, all valid glTF 2.0, embedded buffers, **no textures** — 23 named color materials), FBX, OBJ, DAE, STL; 2D renders in `Isometric/`, `Side/`
- Authorship evidence: same publisher-level Kenney statements as the other Kenney packs (§ Source check); pack dated 2020, predates generative 3D tools.
- **Status: license verified; authorship partially verified (author statement, not audited)**

### KolosStudios — Forklift (Poly Pizza `DTQBuenKJY`) — **skipped, quarantined (not downloaded)**
- Page https://poly.pizza/m/DTQBuenKJY: creator "KolosStudios" (profile has no website/socials), `Licence: "CC-BY 3.0"` (link creativecommons.org/licenses/by/3.0), uploaded 2022-02-06, source type FBX, 1590 tris, not animated.
- Download button requires Cloudflare Turnstile verification (CAPTCHA) → per task not bypassed; the static viewer GLB was deliberately not fetched. Manual download from the page is needed.
- Provenance open: no evidence KolosStudios is the original author (no external profile, no original source, no no-AI statement). CC BY 3.0 requires attribution ("Forklift by KolosStudios, CC BY 3.0, via Poly Pizza").
- **Status: unverified — do not use until authorship is confirmed.**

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

## Derived assets (Phase 1.1)
Recolored copies of Kenney palette atlases in `derived-assets/` — conventional, deterministic programmatic modification of human-made CC0 textures (per-swatch color mapping in linear RGB; size, alpha, UVs unchanged; originals untouched). **Not generative AI.** Method, per-file source and MD5s: `derived-assets/README.md`, `derived-assets/manifest.json`; swatch → model usage: `derived-assets/RECOLOR_REPORT.md`. Generated by `npm run atlases` from `derived-assets/recolor.config.json`. Their status follows the source pack (above).

## Source check 2026-12-01 (task 003)
Pages fetched automatically (plain HTTP, no browser, no raw HTML kept) on 2026-12-01. Quotes are as returned; **a public author statement is not an independent audit of every model.** Each line still needs a developer browser check + archived snapshot before anything is marked verified.

| Source | Result | License evidence | Authorship / no-AI evidence |
|---|---|---|---|
| Steam, Kenney Game Assets All-in-1 (store.steampowered.com/app/4059160) | loaded; developer/publisher Kenney; release date shown "10 Dec, 2026" (not yet released) | "License suited for commercial projects (no attribution required)" | "Everything hand-made, absolutely no generative AI involved" — publisher-level statement for the bundle, not per pack/model |
| kenney.nl/support | loaded | "all game assets on the asset pages are public domain licensed (CC0) … even in commercial projects"; "Attribution is not required" | AI not mentioned |
| kenney-assets.itch.io/car-kit | loaded; status Released; no version or date shown | "CC0 1.0 Universal" | "No generative AI was used" (itch content field = author's self-declaration) |
| ankersassets.itch.io/low-poly-construction-pack | loaded; no dates shown | "Creative Commons Zero v1.0 Universal" | "No generative AI was used" |
| itch.io/t/1729062 (forum post) | loaded; topic by Anker's Assets, created **2021-10-30** | "Available for free and has no copyright" | Publication 2021 predates mainstream generative 3D tools — supports, does not prove, human authorship. **The post links to `edlunn03.itch.io/low-poly-construction-pack`, a different account** than our download source → needs developer check which upload is the original |
| Patreon, Quaternius "Free LowPoly Car" (post 22853552) | **HTTP 403 — not readable automatically; needs manual check** (2018 date, contents unconfirmed) | — | — |
| quaternius.itch.io/lowpoly-cars | loaded; no dates shown; links to patreon.com/quaternius, no quaternius.com link | "CC0 License" | "No generative AI was used" |

**Local copies vs archives** (original zips are not kept in the repo, so no checksum comparison is possible):
- Kenney Car Kit: local `License.txt` = "Car Kit (3.1)", created 02-04-2026; itch lists `kenney_car-kit.zip` 3.4 MB without a version → **local version ↔ current itch archive not confirmed**. Local unpacked folder 14 MB (includes previews/FBX/OBJ).
- Kenney Factory Kit 3.0 (used in the prototype: `screen-panel-small`): only the publisher-level Steam/support statements apply; its own itch/kenney.nl page was not checked in this task.
- Anker: itch lists `Low Poly Construction.zip` 2.3 MB, "80 Low poly assets"; local folder has **81** model files (manifest) → small count mismatch, needs developer check (extra file or page rounding). Matches our `SOURCE.txt` (upload 5273478).
- Quaternius: itch file `Realistic Car Pack - Nov 2018.zip` 2.6 MB = local folder name. Not used in the prototype.

Resulting status (unchanged rule: no production approval while any item is open):
| Pack | License | Human authorship | Status |
|---|---|---|---|
| Kenney (4 packs) | verified (local `License.txt` + kenney.nl/support) | author statements captured (Steam bundle, itch car-kit), automated only | **partially verified** |
| Anker | itch page only (no file in archive) | itch no-AI field + 2021 forum post; original-account question open | **partially verified** |
| Quaternius | local `License.txt` | itch no-AI field; 2018 Patreon post unreadable (403) | **partially verified** |

## Verification still needed from the developer
1. Kenney (4 packs): confirm the Steam "hand-made, no generative AI" statement and the itch car-kit no-AI field in a browser, archive snapshots; check the Factory Kit page; confirm local Car Kit 3.1 = current itch/kenney.nl archive. Download dates/URLs not recorded.
2. Anker: confirm CC0 + "No generative AI was used" in a browser, archive a snapshot (archive has no license file); resolve `edlunn03` vs `ankersassets` (which is the original author account); explain 81 local models vs "80 assets".
3. Quaternius: open the 2018 Patreon post manually (403 to automated fetch); confirm it = quaternius.itch.io/lowpoly-cars; archive a snapshot.
4. Replace/confirm the automated captures in `docs/provenance/` with your own browser snapshots.
5. Visual review and final approval of the specific assets in `ASSET_SHORTLIST.md` / the prototype have **not** been done yet.

## Production usage
None in a public/production build. **Internal prototype only (Phase 2.0, `dist-game/`, not for release):** these unverified candidates are loaded and copied by `vite.game.config.ts` from `src/game/gameAssets.json`; they must not ship publicly until the items above are closed.

| Asset | Pack | Local path | Prototype usage | Status |
|---|---|---|---|---|
| `car-kit/sedan` (+ derived `colormap.scrap-neutral.png`) | Kenney Car Kit 3.1 | `asset-library/kenney_car-kit/Models/GLB format/sedan.glb` | the car; separate wheel nodes removed by the player | candidate, partially verified |
| `factory-kit/screen-panel-small` (+ derived `colormap.scrap-yellow.png`) | Kenney Factory Kit 3.0 | `…/kenney_factory-kit_3.0/Models/GLB format/screen-panel-small.glb` | sale terminal | candidate, partially verified |
| `construction-pack/pallet` | Anker | `asset-library/ankers_construction-pack/Low Poly Construction/Pallet.fbx` | wheel stack | candidate, partially verified |
| `construction-pack/skip` | Anker | `…/Skip.fbx` | metal bale storage | candidate, partially verified |
| `construction-pack/fence-b` | Anker | `…/Fence B.fbx` | yard fence | candidate, partially verified |
| `nature-kit/stone-{larged,largeb,smallh,smallg}`, `nature-kit/grass-large` | Kenney Nature Kit 2.1 | `asset-library/kenney_nature-kit_2.1/Models/GLTF format/{stone_largeD,stone_largeB,stone_smallH,stone_smallG,grass_large}.glb` | desert decor (Task 006); recoloured at runtime by material (stone `#D89A7C`, dry grass `#C9A25E`), not interactive | candidate, partially verified |
| `car-kit/debris-{tire,bumper,door}` (+ derived `colormap.scrap-neutral.png`) | Kenney Car Kit 3.1 | `…/kenney_car-kit/Models/GLB format/debris-*.glb` | desert decor (Task 006), not interactive | candidate, partially verified |
| `car-kit/{suv,van,hatchback-sports,suv-luxury,truck}` + reused `car-kit/sedan` (+ derived `colormap.scrap-neutral.png`) | Kenney Car Kit 3.1 | `…/kenney_car-kit/Models/GLB format/{suv,van,hatchback-sports,suv-luxury,truck}.glb` | yard composition (Tasks 008/012): 6 stored old cars (4 wheelless) + stack of 3 flattened hulks; runtime dust tint + `rusty_metal_02` wear, not interactive | candidate, partially verified |
| `car-kit/debris-{plate-a,drivetrain}` (+ derived `colormap.scrap-neutral.png`) | Kenney Car Kit 3.1 | `…/kenney_car-kit/Models/GLB format/debris-{plate-a,drivetrain}.glb` | 3 scrap piles together with tire/bumper/door debris (Tasks 008/012), not interactive | candidate, partially verified |
| `city-kit-industrial/building-h` (+ derived `colormap.scrap-steel.png`) | Kenney City Kit Industrial 2.0 | `…/kenney_city-kit-industrial_2.0/Models/GLB format/building-h.glb` | workshop/garage behind the fence (Tasks 008/012), scaled ×0.55, `rusty_metal_02` wear, not interactive | candidate, partially verified |
| derived `red_sand_{diff,nor_gl}_512.jpg` | Poly Haven Red Sand (CC0) | `derived-assets/polyhaven_red_sand/` from `asset-library/polyhaven_red_sand/*_1k.jpg` | sand ground + road (runtime tint) | license verified, authorship partially verified |
| derived `rusty_metal_02_diff_512.jpg` | Poly Haven Rusty Metal 02 (CC0) | `derived-assets/polyhaven_rusty_metal_02/` from `…/rusty_metal_02_diff_1k.jpg` | rust wear mask on skip/fence/press/terminal; bale surface; car-body condition patterns (Task 007, runtime shader, no new files) | license verified, authorship partially verified |

Task 006 additions are **approved for the internal prototype only, not for release** (same open items as above). Derived textures: plain 512² downscales (`derived-assets/README.md`, hashes in `derived-assets/textures.json`). Shipped with the game build: the 3 derived JPGs + 8 GLBs above + `kenney_nature-kit_2.1/License.txt` + both Poly Haven `SOURCE.txt` sidecars (≈ 405 KB); 1K originals and the rest of the Nature Kit are not shipped. Integrity of the not-yet-committed Task 005 folders is pinned in `scripts/verify/approved-packs.json` (checked by `npm run verify`).

Tasks 008/012 additions (the rows above marked 008/012) are **internal prototype candidates only, not for release** (same open provenance items). `city-kit-industrial/shipping-container-a` was added to the load list in 008 but never placed — removed from `gameAssets.json` in 012 (original file untouched, not shipped).

**Temporary primitives (no asset, engineering placeholders, not disguised as assets):** hydraulic press (bed, columns, beams, cylinder, rod, plate — Three.js boxes/cylinders in palette colors, `src/game/scene/press.ts`), metal bale (box, `World.ts`), floating hint arrow (cone), wheel target rings (torus), ground/pads/paint lines (planes). To be replaced by human-made models when available.
