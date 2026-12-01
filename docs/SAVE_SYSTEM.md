# Save system

Status: **minimal version implemented (Phase 2.0 prototype)** — `src/services/save/` (SaveManager, SaveTypes, LocalStorage/Memory adapters), game validator `src/game/state/validate.ts`. Not yet: IndexedDB/platform adapters, periodic checkpoints, persisted reward history beyond the capped ledger. Test-mode reset (`?test`, `SaveManager.reset()`): deletes only this save's main/backup/corrupt keys and blocks further writes from that page before reload, so the old backup can't be restored. Persistence is a core requirement — Bumper Logic lost progress on mobile.

## Proposed structure (adapt to codebase)
`src/services/save/` — SaveManager, SaveStorage, SaveValidator, SaveMigration, SaveTypes, `adapters/` IndexedDB, LocalStorage, PlatformStorage.

## When to save
Periodic autosave; checkpoints; after purchases, sales, equipment placement, construction, unlocks and other important transactions; **before ads**; on `visibilitychange` (hidden).
Never rely only on `beforeunload`/`pagehide` — mobile may kill the page silently.

## Robustness
- Survive refresh, tab close, mobile suspension, OS interruption, unexpected reloads, ad interruptions.
- Keep last valid save + backup; validate on load; versioned format + migrations.
- Corrupted save → recover from previous valid checkpoint. **Never overwrite valid progress with corrupted/default data.**
- Detect storage unavailability (IndexedDB/LocalStorage may be missing) → fallback / platform storage; report `storage_unavailable`.

## Data integrity
Unique id per economic transaction; transactional state updates. Protect against double rewards, duplicate purchases/sales/production output, race-condition negative balances, resources vanishing after reload, partial transactions, invalid states. Persist reward transaction history.

## Persisted state (eventually)
Balance, vehicles, inventory, resources, equipment (+ upgrades, positions), buildings, employees, production chains and progress, technologies, contracts, tutorial progress, settings, reward history.
Persist authoritative game state only — never Three.js objects; rebuild scene from state.

Tests: see `QUALITY_CHECKLIST.md`.
