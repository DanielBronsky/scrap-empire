# Advertising

Status: **not implemented. No production ads before Phase 6; MockProvider only during prototyping.**

## Architecture (proposal)
`src/services/ads/` — AdManager, AdPolicy, AdState, AdTypes, `providers/` Playgama, GameMonetize, CrazyGames, Mock. Build real providers only when needed. Game logic never calls SDKs directly.

## Core requirements
- One active request at a time; no concurrent/duplicate requests; no auto ad loops.
- Track lifecycle; handle SDK init, errors, unavailability, unexpected and missing callbacks; timeout + recovery.
- During ad: pause gameplay + relevant simulation timers, pause/mute audio; restore safely after.
- **Save before playback**; never reset progress after an ad.
- Rewarded ads: player-initiated only; reward only on successful completion per provider contract; idempotent reward transactions.

## Placement
Only at natural gameplay boundaries (where the platform allows). Never interrupt: dismantling, crushing, active equipment interaction, resource collection, tutorials, important decisions, construction placement, critical transactions.

## Platform policies — independent config per platform
Historical values (Bumper Logic, **not authoritative**):
- Playgama: first interstitial ≥ 300 s; then ≥ 180 s between interstitials.
- GameMonetize: previously communicated a different expectation involving the first Quick Play interaction (details not recorded).

Before any production integration verify current official docs: SDK, placement rules, init, rewarded behavior, persistence APIs. Don't invent requirements.

Tests: see `QUALITY_CHECKLIST.md`.
