# Loading & platform SDK

Status: **design, except the startup part of stage 3 (task 014: static loader, critical/deferred assets, local startup marks).** No SDK, ads, purchases or server are connected. One spec for tasks 009 (loading / SDK / analytics audit) and 010 (platform advertising audit) — don't create parallel ones. Task status: `ROADMAP.md` only.
Provenance note (task 011, 2026-12-01): 009 and 010 ran in parallel; 010 rewrote this file and the 009 sections were lost. §2, §4, §5 were restored from the developer's 009 report, `ROADMAP.md`, `TECHNICAL_ARCHITECTURE.md`, `ANALYTICS.md` and the 009 spec. 009 details not present in those sources are lost and are **not** re-invented here.

Ads detail: `ADVERTISING.md`. Events/metrics: `ANALYTICS.md`. Save: `SAVE_SYSTEM.md`.

## 1. Evidence levels (keep separate)
| Level | Meaning | Examples |
|---|---|---|
| **Fact (official doc)** | Read in the official doc, date recorded | GameMonetize README (§8) |
| **Support statement** | Given to the developer by platform support; not checked against public docs | Playgama metric definitions (§2) |
| **Historical remark** | Moderation remark on another game (Bumper Logic) | GameMonetize 30.11.2026, see §8 |
| **Historical measurement** | One run, stated conditions, not re-measured | §4 |
| **Hypothesis / internal target** | Ours; never presented as a platform rule | cooldowns, 3–5 s to control, `LESSONS_LEARNED.md` §C |
| **Unverified** | Capability assumed by nobody until its doc is read | all Playgama / CrazyGames capabilities |

## 2. Playgama metric definitions (support statement, task 009)
Relayed by the developer from Playgama support; **not verified against current public docs**. Never equate internal events/metrics with these; never extend sessions artificially.
- **Campaign Gameplays** — approximate delivery of ad traffic by clicks/impressions, not real game sessions.
- **Launches** — game loaded and Playgama Bridge initialised (`bridge.initialize()`).
- **Plays** — sessions of ≥ 30 s after load **and** `game_ready` sent.
- **Qualifying Plays** — sessions that passed the platform's checks.
- **Sandbox Avg Play Time** — mean over the last 200 Qualifying Plays.
- **Ad Shows per Play** — mean ad shows over all Qualifying Plays.

## 3. Current startup chain (code, task 014, 2026-12-02)
0. `game.html`: static loader `#boot` (inline CSS, spinner + text, no %), painted before any JS; build adds `<link rel="preload">` for the critical files (`vite.game.config.ts` `criticalPreload`). Script download failure → error text + «Повторить» (reload). App failure (`loading_failed`) → same error state.
1. `game.html` → `src/game/main.tsx`: imports `state/store.ts` (module init: storage probe, `AnalyticsManager`, `SaveManager.load()` main→backup→new, `recoverInterrupted`, immediate save, `SessionTracker`), then `analytics.track('game_launched')`, `session.start()` (`session_started`), global error handlers, first `pointerdown` → `first_interaction` (fires even on the loading screen).
2. `src/game/App.tsx`: **critical tier** (`src/game/criticalAssets.ts`: car, terminal, pallet, skip, fence + garage in the desert look; sand colour + rust textures) → `initial_assets_loaded` → `new World` → loader removed (before the canvas mounts) → `loading_completed` → `GameCanvas` + `Hud` → first framed frame with the picker bound = **`scene_ready`** (controls ready) → **deferred tier** in the background: 15 decor models (max 3 in flight) + sand normal map (flat 512² placeholder swapped in place) → `World.addDecor` → `decor_loaded`. A failed decor model is skipped (`decorFailed`), never an error. Save restore needs only the critical tier. **No menu; the yard is playable as soon as it renders.** Images are shared per load (`GameAssetLoader`): each pack `colormap.png` fetched once, one `Source` per atlas, one texture per derived atlas.
3. Gameplay: input → `intents.perform()` → `store.dispatch()` (pure `logic.apply`, tx-id ledger, synchronous save after every accepted action). Time-driven animations: `World.update(dt)` from `GameCanvas` `useFrame`; animation end dispatches `carArrived` / `completeCrush`.

## 4. Measurements (historical, task 009 — not re-measured)
Source: developer-relayed 009 report, 2026-12-01. **One run each**, headless Chrome + SwiftShader, local server. The build included **unfinished Task 008 changes** (asset list with 10 models not yet placed by code). Indicative only — not a guarantee, not a mobile result.
| What | Value |
|---|---|
| JS (one chunk) | 1.31 MB raw / 360 KB gzip |
| Requests before first frame | 46, ≈ 2.37 MB |
| Scene ready, unthrottled | 0.86 s cold, 0.31 s warm cache |
| Emulated 4G (1.6 Mbit/s, 150 ms RTT, CPU ×4) | **12.4 s** with JS compression, **16.9 s** without |
| Pack atlas `colormap.png` | fetched **14×** (one copy per GLB) |
**Not checked:** real devices (weak Android, iOS), real hosting/CDN compression, platform iframes. Other numbers: Phase 2.0 bundle 1.29 MB; Task 006 build 1 637 656 → 2 052 356 B (`ROADMAP.md`, build output size, not network).
Before any optimisation: reproducible baseline (committed script, fixed profile, several runs, real Android) — see §10 stage 2.

### Task 014 baseline vs result (2026-12-02) — `scripts/measure-startup.mjs`, data `docs/perf/startup-{before,after}.json`
Production build on a local static server (gzip for html/js/css/json, binary assets uncompressed; html no-cache, rest max-age), headless Chrome + **SwiftShader (CPU, not a mobile GPU)**, 390×844, 3 runs per scenario, **median**. slow = CDP 1.6 Mbit/s down / 750 kbit/s up, RTT 150 ms, CPU ×4. `firstFrame` = first WebGL draw into the screen; `controls` = first animation frame after it with the HUD mounted (app mark `se:controls` agrees within a few ms). Bytes = `transferSize` up to `controls`.
| Scenario | first frame before → after | controls before → after | requests / KB before controls |
|---|---|---|---|
| fast cold | 223 → 438 ms | 293 → 513 ms (runs 298 / 513; before 290 / 293) | 43 / 2133 → 17 / 946 |
| fast warm | 200 → 196 ms | 268 → 265 ms | 43 / 1 → 21 / 2 |
| **slow cold** | **11.80 → 5.68 s** | **11.92 → 5.78 s** | 43 / 2133 → 17 / 946 |
| slow warm | 0.67 → 0.64 s | 0.81 → 0.74 s | 43 / 1 → 21 / 2 |
Everything incl. decor: 43 requests / 2133 KB → 33 / 2136 KB (pack atlas 13 → 3 fetches; decor + normal map finish after controls — slow cold ≈ 12.1 s, i.e. later than the old all-at-once 11.9 s, by design). JS 1.29 MB / 358 KB gzip (unchanged, one chunk); `dist-game` 3.06 MB. The first run in a fresh browser is slower in both builds (~3 s fast cold: GPU program cache empty) — the median hides it. Fast cold/warm: no gain expected; fast cold varies 0.3–0.5 s between runs in both builds (SwiftShader), 3 runs are not enough to separate that from noise.
- Slow cold is now bandwidth-bound: ≈946 KB at 200 KB/s ≈ 4.7 s + RTT; the JS (358 KB) arrives last because preloads share the link (`boot` ≈ 5.3 s). Further gains need fewer critical bytes: rust texture 125 KB (also drives wear + the active car's condition → deferring it changes the first frames' look: developer decision), car GLB 172 KB, garage 91 KB (camera zone), JS (brotli on hosting, code splitting — not done).
- Found while measuring: a full-screen DOM layer over the canvas during the first frame delayed shader compilation by ~1 s in headless Chrome; the loader is therefore removed when the World exists, right before the canvas mounts (same moment the old React loader disappeared). Real devices unknown.
- **Not measured:** real Android / iOS, real hosting/CDN (compression, HTTP/2), platform iframes. Stays open (§10 stage 2).

## 5. Bottlenecks & startup target (task 009)
Bottlenecks (from the 009 audit; task 014 fixed the first five for decor/atlases/loader/readiness — see §4): every model and texture gates the first frame; pack atlas downloaded per model and duplicated as GPU textures; blank page until the JS bundle runs; single JS chunk; no `scene_ready` / `gameReady` signal; `first_interaction` can fire before the scene is ready.
Target sequence:
```
page open → static loader in game.html → minimal app bootstrap
          → PlatformService.init() (parallel to asset load; bounded by INIT_TIMEOUT)
          → critical assets + save → scene/UI/input ready (= scene_ready)
          → platform gameReady() if documented (after scene_ready AND sdk ready/unavailable)
          → [start gate only where the platform policy requires it, §8] → first gameplay action
          → deferred assets (non-critical decor, later locations/sounds) in the background
```
Target techniques (apply only after measurements justify them): critical vs deferred asset tiers; one shared atlas texture per pack; loaders split by format (FBX loader out of the start path); code splitting; GLB/texture compression evaluated; low-tier GPU profile from measured frame time. No extra menu, teach inside the game, first car / reward / upgrade fast. Internal targets: `ANALYTICS.md` § Metric definitions.

## 6. Gaps in existing services (relevant to platforms/ads)
| Need | Today | Gap |
|---|---|---|
| Platform layer | none | no `src/services/platform/`; no SDK readiness, no capability flags |
| Pause | none | nothing stops `World.update`, input or HUD; no pause reasons (`GameCanvas.tsx`, `intents.ts`) |
| Audio | **no audio at all** | mute-by-reason must be designed before sound is added |
| Session | `SessionTracker` (active/total ms, heartbeats, visibility) | no `paused`/`ad` time buckets; no `session_ended`; session id = random per page load (OK, anonymous) |
| Analytics | `AnalyticsManager` (typed union, local ring buffer) | no build version, platform, device class fields on every event; no ad/sdk events |
| Save | `SaveManager` (envelope, checksum, backup, tx ledger) | no explicit `checkpoint('before_ad')` reason; no platform storage adapter; reward ledger capped (200) |
| Game ready | `loading_completed` in `App.tsx` | no distinction scene-ready vs `game_ready` sent to a platform |
| Purchases | none | none needed before Phase 6+ |

## 7. Target architecture (proposal — implement only by roadmap stage)
```
src/services/platform/  PlatformService.ts (contract + capabilities), PlatformTypes.ts,
                        adapters/{Local,GameMonetize,Playgama,CrazyGames}.ts  (future: Android, iOS, OwnSite)
src/services/ads/       AdManager.ts (state machine, single-flight, timeouts), AdPolicy.ts (per-platform config)
src/services/analytics/ AnalyticsManager (existing, extended), SessionTracker (existing = SessionManager role)
src/services/save/      SaveManager (existing; future PlatformStorage adapter)
src/services/purchase/  PurchaseService — Phase 6+ only, only if a platform documents IAP
src/game/pause.ts       PauseController: set of reasons {user, ad, hidden, ...}
```
Naming: 009's "PlatformAdapter" = one adapter implementing the 010 `PlatformService` contract; 009's "standalone/mock" = `Local`. Existing classes keep their roles: **SessionTracker = session manager**, **SaveManager = SaveService**, AnalyticsManager = AnalyticsService. Game code imports only `AdManager`, `PauseController`, `analytics`, `saves` — never an adapter or SDK global.

### PlatformService contract (minimal; SDK specifics live only in adapters; exact SDK calls verified against official docs before integration)
- `id`, `capabilities` (below), `init(timeoutMs) → 'ready' | 'unavailable' | 'failed'` (once; idempotent; never throws).
- `gameReady()` — platform "loaded/ready" notification if the platform has one; once per page; never before `scene_ready`.
- `gameplayStart()/gameplayStop()` — only if documented by the platform.
- `showInterstitial(placement) → Promise<AdOutcome>`; `showRewarded(placement) → Promise<AdOutcome>` (only when capability true).
- `storage?` (cloud save adapter), `auth?`, `purchases?`, `leaderboards?` — optional, behind capabilities.
- `onPauseRequest/onResumeRequest` hooks the adapter raises from SDK events (e.g. GameMonetize `SDK_GAME_PAUSE/START`).
`AdOutcome = { result: 'completed' | 'skipped' | 'no_fill' | 'failed' | 'start_timeout' | 'safety_timeout' | 'unavailable', started: boolean, rewarded?: boolean, ms }`.

### Capability flags
| Capability | Local | GameMonetize | Playgama | CrazyGames |
|---|---|---|---|---|
| interstitial | mock | **yes** — `sdk.showBanner()` (README) | unverified | unverified |
| rewarded | mock | **not documented** in README → false | unverified | unverified |
| banner (display) | no | not documented | unverified | unverified |
| IAP | no | not documented → false | unverified | unverified |
| cloud saves | no | not documented → false | unverified | unverified |
| auth | no | not documented → false | unverified | unverified |
| leaderboards | no | not documented → false | unverified | unverified |
| game-ready signal | n/a | not documented | `game_ready` (support statement, §2) | unverified |
"Unverified" = false at runtime until the official doc is read and recorded here with a date. Missing capability → feature hidden, game fully playable.

### Lifecycle
Sequence: §5. SDK init failure / timeout → adapter state `unavailable`, ads disabled for the page, game continues. Late `SDK_READY` after timeout may re-enable ads **only** for later placements, never retro-fires a skipped start ad. No ad at page load (all platforms). `game_ready` never sent before `scene_ready`. Internal launch metrics are always labelled internal, never equated with Playgama Launches/Plays.

## 8. GameMonetize (official doc read 2026-12-01)
Sources: `gamemonetize.com/sdk` (hub page, "Last Update: February 2026", no API details), GitHub `MonetizeGame/GameMonetize.com-SDK` README (the only API doc), blog "Optimal locations…" (11.03.2024). Download links (Google Drive) and Unity/Construct SDKs not read.
- **Facts:** `window.SDK_OPTIONS = { gameId, onEvent(a) }` set **before** loading `https://api.gamemonetize.com/sdk.js` (loader inserts script `id="gamemonetize-sdk"` once). Ad call: `sdk.showBanner()` (README's guard `sdk.showBanner !== 'undefined'` is a bug — use `typeof sdk?.showBanner === 'function'`). Events (`a.name`): `SDK_READY`; `SDK_GAME_PAUSE` — "every time a video advertisement is ready to play", game must pause **and mute** (background audio during ads forbidden); `SDK_GAME_START` — "advertisement done, resume game logic and unmute". No request id, ad type, error, no-fill or rewarded event documented. Blog: optimal locations = "Play" button and Win/Lose screens; "We do not allow ads to be displayed upon the initial game load." No frequency/cooldown/first-ad number documented; SDK-side capping not documented.
- **Historical remark (Bumper Logic, approved 30.11.2026 after rework, per developer):** "ads must show after game load, quick play button also add". Consistent with the blog (ad on Play, not on load). Remark about that game; applies to GameMonetize only.
- **Consequences for Scrap Empire (design):** GameMonetize build gets a lightweight start overlay with one **Play / Continue** button over the already-rendered yard, shown after scene_ready. Its tap is the start gate → `showBanner()` → game starts on `SDK_GAME_START` or timeout. Other platforms: no overlay unless their docs require it.
- **Open:** does `SDK_GAME_START` fire when there is no fill / adblock? (undocumented → start timeout handles it); does a second `showBanner()` during an ad do anything? (single-flight prevents it); exact moderation expectations today — re-check before submission.

## 9. Playgama / CrazyGames
Only the Playgama support statements (§2) exist — **not verified against public docs**. CrazyGames: nothing read. Before each integration: read the current official SDK docs, record date + URL here, fill the capability table and the policy in `ADVERTISING.md`. Don't port GameMonetize's start-gate rule to them.

## 10. Stages (single order; status lives in `ROADMAP.md`)
Each stage = own task with its own approval. Regression checks every stage: full car loop, saves/reload, touch, (ads when present); real devices + slow-network profile where stated.
1. **Finish Task 008** + developer visual review.
2. **Reproducible loading baseline** (committed script, fixed network/CPU profile, several runs, cold/warm, real Android + real hosting) + **real playtest** (`PLAYTEST.md`). (009 "base measurements")
3. **Minimal startup optimisation** — *startup part done in task 014 (headless; see §3–4); real-device numbers still open*: static loader; critical asset tier; exact readiness (`scene_ready`) with no false first actions; then bundle split / texture reuse only as stage-2 numbers justify. Internal funnel events added here. (009 "startup optimisation" + "internal events")
4. **Gameplay evaluation and mechanics expansion** (Phase 3 validation, then Phase 4/5 per ROADMAP).
5. **Platform layer + mock** (separately approved): contract + Local adapter + PauseController + AdManager; lifecycle/failure tests via mock (`ADVERTISING.md` matrix); analytics + save hooks. (009 "mock/standalone adapter"; 010 stages 1–3)
6. **SDK / ads** (separately approved; production ads only in Phase 6, CLAUDE rule 10): one platform adapter at a time after reading its current official SDK docs; then real devices in the platform iframe + slow network. (009 "Playgama" + "other platforms"; 010 stages 4–5)
Readiness criteria for 5–6 (from 010): mock off → game identical; mock covers all outcomes; all matrix rows pass incl. repeated taps, late/duplicate/missing callbacks, refresh during ad; playtest export shows ad metrics, no duplicate rewards after reload; platform QA/sandbox works, SDK blocked → game playable; real devices: no stuck pause/mute, saves intact.

## 11. Open questions
- Reproducible baseline numbers (stage 2); Game Ready Rate denominator in practice.
- Which platform first (Playgama per 009, or GameMonetize given the fresh approval)?
- Whether the Play overlay counts as "extra menu" on GameMonetize only (design says yes, GM-only).
