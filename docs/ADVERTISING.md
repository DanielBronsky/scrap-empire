# Advertising

Status: **not implemented; design only (task 010). No production ads before Phase 6; MockProvider (Local adapter) only during prototyping.**
Platform contract, capabilities, SDK facts: `LOADING_AND_PLATFORM_SDK.md`. Events/metrics: `ANALYTICS.md`.

## Architecture
`src/services/ads/` — **AdManager** (state machine, single-flight, timeouts, pause/save hooks, analytics), **AdPolicy** (per-platform config + opportunity check), adapters live in `src/services/platform/adapters/`. Game code calls only `ads.opportunity(placement)` / `ads.rewarded(placement)`; never an SDK.

## Core requirements
- One active request at a time; no concurrent/duplicate requests; no auto ad loops; no retry inside the same opportunity.
- Track lifecycle; handle SDK init, errors, unavailability, unexpected/duplicate/late/missing callbacks; timeouts + recovery.
- During ad: pause simulation, input and audio via **reasons** (`ad`), never touching the `user` pause / user mute.
- **Save before playback** (`saves.save(state, 'before_ad')`); never reset progress after an ad.
- Rewarded: player-initiated only; reward only on documented completion; idempotent reward tx id (`reward/<placement>/<n>` in the ledger).
- Game fully playable without SDK, with adblock, with no fill.

## State machine (one instance, single-flight)
```
idle ──request(placement)──▶ requested ──(pause event / SDK says started)──▶ started ──(done event)──▶ completed
  ▲          │                     │                                            │
  │          │ policy denied        ├─ START_TIMEOUT, no start ─▶ start_timeout  ├─ SAFETY_TIMEOUT ─▶ safety_timeout
  │          ▼                     ├─ SDK error / throws ──────▶ failed         │
  │       skipped(reason)          └─ adapter unavailable ─────▶ unavailable    │
  └──────────── finalize(): clear ad pause/mute, analytics, policy timestamps ◀──┘  (exactly once per request)
```
- `requested` ≠ shown. Only `started` (GameMonetize: `SDK_GAME_PAUSE` after our `showBanner()`) counts as a start.
- Each request gets a local `attemptId`. GameMonetize events carry **no request id**: an event is attributed to the current attempt only if the machine is in a state that expects it (`SDK_GAME_PAUSE` in `requested`, `SDK_GAME_START` in `started`, or in `requested` = start+finish with zero duration). Anything else (in `idle`, after finalize, duplicate) is **ignored for game state** and logged as `ad_failed {reason:'unexpected_callback'}` sampling-limited. No promise of exact correlation.
- Unsolicited `SDK_GAME_PAUSE` while idle (SDK-initiated ad): honour the platform's documented duty (pause+mute) under reason `ad_external`, guarded by its own safety timeout; never counts as our impression.
- Timeouts are bounded and configured per platform (values = hypotheses, tune with data): `START_TIMEOUT` ≈ 5–8 s (no start → resume, mark `start_timeout`); `SAFETY_TIMEOUT` ≈ 60–90 s after start (no done event → force resume, `safety_timeout`). A late done event after a timeout is ignored (state already `idle`).
- Timestamps: `lastAdAttemptAt` (every request), `lastAdStartedAt` (only on `started`), `lastAdCompletedAt` (only on `completed`). **Cooldowns are computed from `lastAdStartedAt`**; attempts are rate-limited separately (no retry storms after failures).

## Pause / mute / save
`PauseController` holds a set of reasons (`user`, `ad`, `ad_external`, `hidden`, `start_gate`). Simulation runs only if the set is empty: `GameCanvas` passes `dt=0` to `World.update`, intents and HUD reject input while paused. Audio (when it exists) mutes by reason set too. Ad flow: `requested` → save `before_ad` → add `ad` reason **when the platform says the ad is starting** (GameMonetize `SDK_GAME_PAUSE`; Local mock immediately) → finalize removes only `ad`. User pause/mute set during an ad survives. Placements are only chosen where no animation/transaction is in progress, so pausing never splits a transaction.

## Start gate (all entry paths share one gate)
`StartGate.enter(source: 'play' | 'quick_play' | 'continue')` — the only way from start overlay to gameplay. First call wins (single-flight); further taps while pending are no-ops; once passed it's never shown again this page. Policy decides whether a start ad is requested (GameMonetize: yes, one attempt; others: no). Gate always opens on finalize, whatever the outcome.

## Bumper Logic problems → protection → test
| # | Problem | Protection | Test (mock adapter) |
|---|---|---|---|
| 1 | Ad requested before `SDK_READY` | AdManager refuses unless adapter state `ready`; outcome `skipped {reason:'sdk_not_ready'}` | Gate tapped before ready → no `showBanner` call, game starts |
| 2 | Start ad marked shown too early | Mark only on `started`; request sets `lastAdAttemptAt` only | No pause event → `lastAdStartedAt` unchanged, `ad_start_timeout` |
| 3 | Start gate bypassed | All entries via `StartGate.enter`; game input blocked by `start_gate` reason until it opens | Continue/Quick Play/keyboard → exactly one attempt total |
| 4 | Show time updated on failed request | Cooldown uses `lastAdStartedAt`; failures touch only attempt timestamp | Failed request → next opportunity not delayed by full cooldown |
| 5 | Mute stuck without `SDK_GAME_START` | `SAFETY_TIMEOUT` finalizes and removes `ad` reason | Pause event, no start event → audio/sim restored after timeout |
| 6 | Late callbacks break pause | Events only accepted in expecting states; finalize once; never removes `user` reason | `SDK_GAME_START` after timeout / twice / while user-paused → no state change |

## Placements in Scrap Empire
Interstitials only at natural boundaries; a timer only *allows* an opportunity, it never triggers an ad.
| Placement | Available | Verdict |
|---|---|---|
| Start gate (Play / Continue / Quick Play) after scene_ready | now | **GameMonetize only** (blog + Bumper Logic remark); not on other platforms unless their docs require it |
| Car cycle boundary: tap "receive next car" after a crush, yard idle | now | **recommended main interstitial point** (= "next round"; no animation/transaction running) |
| Sale at terminal | now | no — too frequent, it's a transaction |
| Upgrade purchase / opening UI | now | no — transaction / minor |
| Contract completed, big development stage, moving to another yard/location, end of economic event/competition | future (Phases 4–5) | candidates; add when the mechanic exists |
| Rewarded (voluntary bonus, e.g. extra parts) | future | only on platforms with documented rewarded; never needed for base balance |
Forbidden: during car arrival, wheel removal, loading press, crushing, placement, tutorial, any transaction, or within N s of the player's last input (hypothesis: 3 s).
Minimal set now: start gate (GameMonetize) + car-cycle boundary with cooldown.

## Per-platform policy (config, not hardcoded; values = hypotheses unless marked)
| | Local / mock | GameMonetize | Playgama | CrazyGames |
|---|---|---|---|---|
| SDK missing | n/a | game runs, no ads | game runs, no ads | game runs, no ads |
| Start ad | no (optional mock toggle for tests) | yes, on Play/Continue tap after load (doc + remark) | no until docs say otherwise | no until docs say otherwise |
| First interstitial after start | test value | hypothesis ≥ 180 s active play | historical ≥ 300 s (Bumper Logic, not authoritative) | unknown |
| Cooldown (from last *start*) | test value | hypothesis 180 s | historical ≥ 180 s (not authoritative) | unknown |
| Rewarded | mock | not documented → off | unverified | unverified |
Before production: read current docs, record source+date in `LOADING_AND_PLATFORM_SDK.md`, replace hypotheses. Don't invent requirements.

## Test matrix (designed, **not executed**)
Readiness timeout; SDK script blocked (adblock); `showBanner` throws; no fill (no events); pause without start; start without pause; duplicate pause/start; late start after timeout; event while idle; rapid repeated Play/Continue taps; opportunity during crush/arrival (must skip); cooldown after failed vs started ad; page refresh during ad (save `before_ad` restores, no lost/duplicate reward); tab hidden during ad; user pause/mute before and during ad preserved; rewarded completed twice → one reward; rewarded skipped → no reward; analytics storage failing → ads/gameplay unaffected. Real devices + platform QA environment per platform before release.
