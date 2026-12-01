# Scrap Empire — Claude instructions

Browser + mobile 3D scrapyard / recycling / automation tycoon. Solo dev, AI-assisted coding.
Stack: Vite + React + TypeScript + Three.js + React Three Fiber + Drei + Zustand.
**Current phase: 1 — Asset Lab** (see `docs/ROADMAP.md`). No gameplay code yet.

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
- Small, measurable steps. Read only relevant files; don't re-read unchanged large files (`asset-manifest.json` is ~350 KB — query it with `node -e`, don't Read it).
- No unrelated refactoring, no speculative implementations, no unnecessary screenshots/commands.
- Never claim unfinished work is done; report risks and limitations. Concise reports.
- Record significant decisions in `docs/DECISIONS.md`; don't silently change approved requirements.
- Reply to the developer in Russian.

## Tasks
Large task specs live in `tasks/NNN-name.md` (template `tasks/_TEMPLATE.md`). When asked to run one, read only that file + the docs it needs. One task per session; before finishing, update `docs/ROADMAP.md` / `docs/DECISIONS.md`.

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
| Tests, release/moderation checklist | `docs/QUALITY_CHECKLIST.md` |
| Bumper Logic history, targets | `docs/LESSONS_LEARNED.md` |
| Original full approved spec (consult only if docs are ambiguous) | `PROJECT_REQUIREMENTS.md` |

## Commands
`npm run lab` (rebuilds manifest, starts Asset Lab at http://localhost:5173) · `npm run lab:build` (→ `dist-asset-lab/`) · `npm run typecheck` · `npm run manifest`. Asset Lab is an internal tool (`src/asset-lab/`); the game will get its own entry/config in Phase 2.
