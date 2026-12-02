# Scrap Empire — Claude instructions

Browser + mobile 3D scrapyard / recycling / automation tycoon. Solo dev, AI-assisted coding.
Stack: Vite + React + TypeScript + Three.js + React Three Fiber + Drei + Zustand.
**Current phase: 2 — Core prototype** (2.0 done, internal; see `docs/ROADMAP.md`). Game code: `src/game/`, services `src/services/`.

## Hard rules (never break)
1. **No AI-generated assets** of any kind (models, textures, icons, art, music, SFX). AI-assisted *code* is fine; primitives/procedural effects only as engineering tools, never to disguise asset origin.
2. **No Blender / Blender MCP** unless the developer explicitly asks in the current session.
3. **`asset-library/` is read-only.** Never modify, move or convert original files; production copies only what is used.
4. New asset packs only after license + human authorship are verified and the developer approves. Record in `docs/ASSET_CREDITS.md`. Never invent metadata or mark unverified items as verified.
5. **No new dependencies** without justification and developer approval.
6. Gameplay state is authoritative and independent of rendering; never persist Three.js objects.
7. Ads, analytics, save, platform SDKs are isolated services; game logic never calls an SDK directly. Analytics/ads failures must never break gameplay.
8. Every economic transaction has a unique id and is idempotent (no double rewards/purchases/sales).
9. Never overwrite a valid save with corrupted/default data. Don't rely on unload events.
10. No production ad integrations before Phase 6; use a mock provider. Never interrupt dismantling, crushing, placement, tutorials or transactions with ads.
11. Don't invent platform requirements — verify current official docs first.
12. Don't build systems before their roadmap phase; validate the core loop before adding content.
13. Never inflate engagement metrics (forced waits, fake timers, auto-interactions).

## Working style (token budget matters)
- Do only the current task. Read only the docs/files it needs; don't scan the repo or re-read unchanged files (`asset-manifest.json` ~350 KB — query with `node -e`).
- Don't restate approved requirements. No unrelated refactoring, speculative work, subagents, repeated checks or screenshots without a concrete reason.
- Never claim unfinished work is done. Final report ≤ 10 lines: result, checks, problems, changed files.
- Update `docs/ROADMAP.md` / `docs/DECISIONS.md` only on significant changes; always record unfinished work and known issues for the next session in `ROADMAP.md`.
- No git commit/push without the developer's explicit permission.
- Reply to the developer in Russian.

## Tasks
Specs live in `tasks/NNN-name.md` (template `tasks/TEMPLATE.md`). One independent task = one session; small fixes to it stay in the same session.

## Where details live (read only what the task needs)
| Topic | File |
|---|---|
| Phases, current status, next task | `docs/ROADMAP.md` |
| Decisions log, open questions | `docs/DECISIONS.md` |
| Architecture, rendering, performance, mobile, Asset Lab | `docs/TECHNICAL_ARCHITECTURE.md` |
| Gameplay loop, progression, FTUE | `docs/GAME_DESIGN.md` |
| Visual style, palette, materials | `docs/ART_DIRECTION.md` |
| Asset licenses / provenance | `docs/ASSET_CREDITS.md` |
| Persistence | `docs/SAVE_SYSTEM.md` |
| Analytics events, session metrics | `docs/ANALYTICS.md` |
| Advertising | `docs/ADVERTISING.md` |
| Platform SDK contract, capabilities, startup lifecycle | `docs/LOADING_AND_PLATFORM_SDK.md` |
| Tests, release/moderation checklist | `docs/QUALITY_CHECKLIST.md` |
| Bumper Logic history, targets | `docs/LESSONS_LEARNED.md` |
| Original full approved spec (consult only if docs are ambiguous) | `PROJECT_REQUIREMENTS.md` |

## Commands
`npm run lab` (rebuilds manifest, starts Asset Lab at http://localhost:5173) · `npm run lab:build` (→ `dist-asset-lab/`) · `npm run game` (prototype at http://localhost:5174) · `npm run game:build` (→ `dist-game/`) · `npm run verify:game` · `npm run typecheck` · `npm run manifest`. Asset Lab is an internal tool (`src/asset-lab/`); the game has its own entry (`game.html`, `vite.game.config.ts`).
