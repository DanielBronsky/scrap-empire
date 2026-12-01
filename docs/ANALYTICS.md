# Analytics

Status: **minimal local version (Phase 2.0 prototype)** — `src/services/analytics/` (AnalyticsManager → memory + localStorage `scrap-empire.analytics.v1`, SessionTracker for active time). No external provider. Events used: game_launched, loading_completed/failed, session_started, session_heartbeat, first_interaction, vehicle_received, vehicle_part_removed, vehicle_crushed, sale_completed, first_sale_completed, upgrade_purchased, save_failed, checkpoint_restored, storage_unavailable, game_error, progress_reset. Every event carries `run` (playtest run id in localStorage `scrap-empire.run.v1`, survives reloads, new one only after a test-mode reset). Playtest summary + anonymised JSON export: `src/services/analytics/playtestReport.ts`, test panel `?test` (see `docs/PLAYTEST.md`). Metric definitions still open.

## Architecture (proposal)
`src/services/analytics/` — AnalyticsManager, AnalyticsEvents, SessionTracker, AnalyticsTypes, `providers/` Debug, Platform.
Decoupled from gameplay and platform; failures never affect gameplay. Typed payloads, consistent snake_case names. No unnecessary personal data; external providers must meet privacy rules and platform policies.

## Events
- Lifecycle: game_launched, loading_started, loading_completed, loading_failed, game_started, session_started, session_heartbeat, session_ended
- Tutorial: tutorial_started, tutorial_step_completed, tutorial_completed, tutorial_skipped
- Vehicles: vehicle_received, vehicle_inspected, vehicle_dismantling_started, vehicle_part_removed, vehicle_dismantled, vehicle_crushed
- Economy/progress: resource_collected, first_sale_completed, sale_completed, upgrade_purchased, machine_unlocked, machine_placed, automation_started, employee_hired, area_unlocked, contract_started, contract_completed
- Ads: ad_requested, ad_started, ad_completed, ad_failed, rewarded_ad_completed, reward_granted
- System: save_completed, save_failed, checkpoint_restored, storage_unavailable, game_error, performance_issue

## Session measurement
Track separately: total, active gameplay, loading, ad, background tab, paused, idle, active production observation, meaningful interactions.
- An open tab ≠ active play. Watching automation ≠ idle.
- Use visibility, focus, simulation state, interaction history, heartbeats.
- Final session event may never arrive — derive end from heartbeats.

## Funnel
launched → loading completed → gameplay started → first interaction → first vehicle → first part removed → first sale → first crush → first upgrade → first automation → first ad → return session.
Find drop-off points before adding content.

## Open
Precise metric definitions (bounce, D1 retention, "leaving after ad", play time) — to be written before data collection.
