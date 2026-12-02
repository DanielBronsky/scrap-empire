# 005 — Free visual assets acquisition

## Goal
Acquire a small set of free human-created assets for the approved desert junkyard art direction (`docs/ART_DIRECTION.md`). Acquisition only; keep the gameplay prototype unchanged.

## Tasks
1. Check existing files first to avoid duplicate downloads. Use official sources only:
   - Poly Haven: https://polyhaven.com/a/red_sand
   - Poly Haven: https://polyhaven.com/a/rusty_metal_02
   - Poly Haven: https://polyhaven.com/a/rusty_metal_06 (optional, only if freely downloadable)
   - Kenney Nature Kit: https://kenney.nl/assets/nature-kit
   - KolosStudios Forklift: https://poly.pizza/m/DTQBuenKJY (optional; CC BY attribution required, verify exact license and provenance).
2. For Poly Haven use its official API (`https://polyhaven.com/our-api`, `https://api.polyhaven.com/files/{asset_id}`) with a descriptive User-Agent; select 1K JPG/PNG base color, roughness and normal GL maps where useful. No 4K/8K downloads, displacement or redundant formats. Check https://polyhaven.com/license and the creator information for each asset.
3. Download Kenney's official archive with license intact; prefer GLB for the shortlist. For the forklift prefer glTF/GLB and include all required textures and buffers. If downloads need login, CAPTCHA or payment, skip and report the official page for manual download. Do not bypass restrictions.
4. Store originals in the project's existing asset-library structure, separately from production assets. Verify archive contents, file formats and actual texture/model availability; record hashes, author, source URL, date/version, license and evidence of human authorship in `docs/ASSET_CREDITS.md`. Preserve license files. Keep uncertain assets quarantined/unapproved.
5. Add a concise shortlist of only useful assets (sand, rust, rocks, dry vegetation if available, forklift) to `docs/ASSET_SHORTLIST.md` or its existing equivalent, with local paths and known limitations. If a source fails, do not substitute an unapproved library.

## Scope
Budget $0. Explicit approval to download the listed free candidates only, not to approve unverified assets for release. No paid packs, AI-generated art, Blender, changes to original assets, game code, Asset Lab, rendering or dependency installation. Do not download/copy the paid ithappy Junkyard pack or its assets. Do not run unrelated tests. No commit.

## Done when
Available files are downloaded and validated, sources and license evidence recorded, remaining gaps documented. No additional assets included in the game build. Report in Russian, at most 8 lines: downloaded/skipped assets, size, provenance/attribution status, missing items and next action.
