# Analytics

Status: **minimal local version (Phase 2.0 prototype)** — `src/services/analytics/` (AnalyticsManager → memory + localStorage `scrap-empire.analytics.v1`, SessionTracker for active time). No external provider. Events used: game_launched, initial_assets_loaded, loading_completed/failed, scene_ready, first_gameplay_action, decor_loaded (task 014), session_started, session_heartbeat, first_interaction, vehicle_received, vehicle_part_removed, vehicle_crushed, sale_completed, first_sale_completed, upgrade_purchased, save_failed, checkpoint_restored, storage_unavailable, game_error, progress_reset. Every event carries `run` (playtest run id in localStorage `scrap-empire.run.v1`, survives reloads, new one only after a test-mode reset). Playtest summary + anonymised JSON export: `src/services/analytics/playtestReport.ts`, test panel `?test` (see `docs/PLAYTEST.md`). Metric definitions still open.

## Architecture (proposal)
`src/services/analytics/` — AnalyticsManager, AnalyticsEvents, SessionTracker, AnalyticsTypes, `providers/` Debug, Platform.
Decoupled from gameplay and platform; failures never affect gameplay. Typed payloads, consistent snake_case names. No unnecessary personal data; external providers must meet privacy rules and platform policies.

## Events
- Lifecycle: game_launched, loading_started, loading_completed, loading_failed, game_started, session_started, session_heartbeat, session_ended
- Tutorial: tutorial_started, tutorial_step_completed, tutorial_completed, tutorial_skipped
- Vehicles: vehicle_received, vehicle_inspected, vehicle_dismantling_started, vehicle_part_removed, vehicle_dismantled, vehicle_crushed
- Economy/progress: resource_collected, first_sale_completed, sale_completed, upgrade_purchased, machine_unlocked, machine_placed, automation_started, employee_hired, area_unlocked, contract_started, contract_completed
- Ads: see "Platform & ads events" below (supersedes this line's list; `rewarded_ad_completed` = `ad_completed {type:'rewarded'}`, `reward_granted` kept, carries reward tx id)
- System: save_completed, save_failed, checkpoint_restored, storage_unavailable, game_error, performance_issue

## Session measurement
Track separately: total, active gameplay, loading, ad, background tab, paused, idle, active production observation, meaningful interactions.
- An open tab ≠ active play. Watching automation ≠ idle.
- Use visibility, focus, simulation state, interaction history, heartbeats.
- Final session event may never arrive — derive end from heartbeats.

## Funnel
launched → loading completed → gameplay started → first interaction → first vehicle → first part removed → first sale → first crush → first upgrade → first automation → first ad → return session.
Find drop-off points before adding content.

## Launch funnel & session events (design, Task 009; startup part implemented in Task 014)
Context: `docs/LOADING_AND_PLATFORM_SDK.md`. **Implemented (task 014, `src/game/startup.ts`, each also a local `performance.mark('se:<step>')`):** `game_launched` + `ms` (mark `boot`); `initial_assets_loaded {ms, models}` (`critical`); `loading_completed` (World built, unchanged); `scene_ready {ms, first_frame_ms}` (marks `first-frame`, `controls`); `first_interaction` + `scene_ready: bool`; `first_gameplay_action {ms, since_ready_ms, action}` (`first-action`) — first player command the game *accepted* after `scene_ready` (hints/refusals and loader taps don't count); `decor_loaded {ms, models, failed}` (`decor`, cosmetic, not an error). Not implemented: common fields, `game_ready_sent` (no SDK), time buckets, playtest export v2 intervals. Reuse existing events where the meaning matches; no duplicates.
Common fields on **every** event (single definition; added once by AnalyticsManager, not per call): `build` (app version), `session` (random per page load, exists), `run` (exists), `platform` (adapter id), `device` (coarse `mobile`|`tablet`|`desktop` from the existing UA check + pointer; `tier` low/high from measured frame time later), `t_session_ms`, `traffic` (only an allowlisted value the platform SDK exposes; else absent). No PII, no GPU/UA strings, no fingerprinting, no external sending yet.
Time: `ms` = `performance.now()` at the event (navigation start = 0). Semantics: **page** = once per page load (guard flag in memory); **run** = once per playtest run / save (derived from persisted `stats`, like `first_sale_completed`).

| Event | Existing equivalent | When / source | Once | Notes |
|---|---|---|---|---|
| page_open | — | not observable by our JS; reconstructed: navigation start = 0, emitted with `app_boot_started` as `nav` timings (`responseEnd`, `domContentLoaded`) | page | Leaving before JS runs is invisible locally → only platform/server data can measure it |
| app_boot_started | `game_launched` (keep name) | `main.tsx` top | page | |
| sdk_init_started / _completed / _failed | — | adapter `init` | page | defined once in § Platform & ads events below |
| initial_assets_loaded | part of `loading_completed` | critical asset promise resolves | page | `ms`, `bytes` if known; `loading_completed` stays = World built |
| scene_ready | — | first rendered frame after World mount, input bound | page | the honest "controls ready" moment |
| game_ready_sent | — | after `platform.gameReady()` call | page | props `confirmed` (SDK acknowledged) / `ms`; never emitted without the call; never replaces `scene_ready` |
| first_input | `first_interaction` (keep) | first pointerdown | page | add `scene_ready: bool` (today it also fires on the loading screen) |
| first_gameplay_action | — | first accepted player `dispatch` of the page | page | per-run "first" = first `vehicle_received` with `n:1` |
| first_car_processed | derive from `vehicle_crushed` `n:1` | — | run | emit explicitly only if the derived form proves ambiguous |
| first_reward_received | `first_sale_completed` (keep) | | run | money from the first sale = first reward |
| first_upgrade_purchased | derive from first `upgrade_purchased` | | run | |
| tutorial_completed | — | only when an FTUE sequence exists (today: hints only) | run | not before the tutorial is designed |
| session_started / session_heartbeat | exist | | page / 30 s | heartbeat gains `loading_ms`, `idle_ms`, `hidden_ms`, `paused_ms`, `ad_ms` |
| session_ended | — | best-effort on `pagehide`/hidden; **end is derived from the last heartbeat**, the event is optional | page | never relied on (rule 9 spirit) |
| ad_* | — | AdManager | per ad | defined once in § Platform & ads events below |
| game_error | exists | | — | dedupe identical messages per page (count instead of repeats) |

Time buckets (heartbeat): loading (boot → scene_ready), active (visible + interaction < 60 s **or** an operation/production the player started is running — watching production counts), idle (visible, neither), hidden, paused (platform pause), ad. They sum to total.

Funnel intervals (ms from navigation start; per page load, and per run for "first" steps): boot → assets → scene_ready → game_ready_sent → first_input → first_gameplay_action → first car processed → first reward → first upgrade. The anonymised playtest export (`playtestReport.ts`) stays; v2 adds these intervals.

## Metric definitions (internal targets — not platform rules)
- **Time to controls**: navigation start → `scene_ready`. Target 3–5 s, reported separately for cold and warm cache on the reference profile (weak Android device TBD + slow 4G 150 ms RTT / 1.6 Mbit/s). Headless numbers are indicative only.
- **Time to first action**: `scene_ready` → `first_gameplay_action` (measured apart from loading).
- **Game Ready Rate** (internal): page loads with `game_ready_sent` ÷ page loads with `app_boot_started`, same build/period. Target > 90 %. Excludes users who left before JS ran (not observable).
- **Launch-to-Play** (Playgama): platform Plays ÷ Launches for a comparable period, from the Playgama dashboard. Target > 50 %. Internal analogue, always labelled "internal": page loads with `active ≥ 30 s after game_ready_sent` ÷ page loads with `sdk_init_completed` — never reported as the platform figure.
- **Avg session play time** (internal): mean (and median) of final-heartbeat `active_ms` per page load that reached `scene_ready`, excluding `?test` runs; state sample size and period. Target > 10 min. Not the same as Playgama Sandbox Avg Play Time (platform-validated, last 200 Qualifying Plays).

## Platform & ads events (design, task 010 — not implemented)
Extend the existing `AnalyticsManager` union; no second tracker. Loading/funnel events and common fields: § Launch funnel above (single source).
| Event | When (once?) | Key props |
|---|---|---|
| sdk_init_started | adapter `init()` called (once/page) | platform |
| sdk_init_completed | adapter ready (once) — **this is `sdk_ready`**; one event, `sdk_event` prop holds the SDK's name (GameMonetize `SDK_READY`) | ms |
| sdk_init_failed | error or INIT_TIMEOUT (once) | reason: timeout/script_error/blocked/no_sdk/unavailable, ms |
| ad_opportunity | policy evaluated at a placement | placement, allowed, skip_reason |
| ad_requested | adapter call made (= attempt) | attempt, placement, type |
| ad_started | platform signalled start | attempt, ms_from_request |
| ad_completed | done event in `started` | attempt, ad_ms |
| ad_start_timeout / ad_safety_timeout | timeout finalized the attempt | attempt, ms |
| ad_failed | error / throw / unexpected callback | attempt?, reason |
| ad_skipped | opportunity denied (sdk_not_ready, cooldown, busy, no_capability). Emit either this or `ad_opportunity{allowed:false}`, not both — pick one at implementation | placement, reason |
| game_resumed_after_ad | first meaningful input within the return window after finalize | attempt, ms_to_input |
| session_ended_after_ad | page hidden / heartbeats stop inside the window with no input | attempt, evidence: hidden/heartbeat_gap |

Common fields: § Launch funnel above. Ad events add `placement`, `ms_since_prev_ad_start`, `pause_ms`, outcome reason.
- **Return window:** 60 s of visible time after finalize (hypothesis). Input → resumed; hidden/heartbeat gap → `session_ended_after_ad`; open page without input or missing data → **unknown**, never counted as leaving.
- **Active time:** time buckets as defined in § Launch funnel above (active excludes ad, pause, hidden).
- SDK signals ≠ paid impressions; impressions/revenue only from platform reports.

## Ad & monetization metric definitions (internal; platform metrics kept separate)
| Metric | Definition / denominator |
|---|---|
| Time to first ad | `t_session_ms` of first `ad_started`, over sessions that had one (+ share of sessions with none) |
| Requests / starts / completions per session | counts ÷ sessions with `session_started` |
| Start rate | `ad_started` ÷ `ad_requested` |
| Return after ad | resumed ÷ (resumed + ended_after_ad); unknown excluded and reported separately |
| D1 / D7 / D30 | needs a persistent anonymous player id (`run` is per test run) — platform reports or a later decision |
| Revenue per 1000 sessions / per active user, payer conversion | platform reports joined by date + build; never from SDK events |
Avg session time: see § Metric definitions above (single definition). Playgama Launches / Plays / Qualifying Plays / Ad Shows per Play are platform definitions (`LOADING_AND_PLATFORM_SDK.md` §2, support statement) and are never equated to these.

## Open
Precise metric definitions (bounce, D1 retention, play time) — draft above, finalize before data collection. Persistent player id for retention (privacy + platform rules).
