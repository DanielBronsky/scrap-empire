# Playtest script — core loop, first 5–10 minutes (Phase 2.0)

Goal: can a new player understand and complete the loop (car → 4 wheels → press → sell → upgrade) without help?

## 1. Launch
- **PC:** `npm run game` → http://localhost:5174/?test
- **Phone (same Wi-Fi):** `npm run game:lan`; Vite prints `Network: http://192.168.x.x:5174/` → open `http://192.168.x.x:5174/?test` on the phone. If it doesn't open: macOS firewall must allow incoming connections for `node`; guest/office Wi-Fi often isolates clients.
- Stop any other `npm run game` first (Vite refuses a second dev server of this project).
- `?test` adds a small «Тест ☰» button (bottom right) for the observer only. Without `?test` it is never shown.

## 2. Before each tester
«Тест ☰» → «Сбросить прогресс…» → «Да, сбросить». Deletes this game's save **and** its backup, starts a new run id; other site data is untouched. The page reloads into a fresh game ($0, hint «Прими первую машину»).

## 3. Play (5–10 min, observer silent)
Say only: «Это прототип игры про автосвалку. Играй как хочешь, думай вслух. Я не буду подсказывать.» Hand over the device. Don't point, don't answer «what do I do?» — note it instead. Stop at 10 min or when the tester stops on their own.

## 4. What to note
- Time / moment of confusion: first tap, finding the wheels, understanding «В пресс», finding the terminal / «Продать».
- Did they notice the upgrade, understand what it does before buying, notice its effect on the next car?
- Taps that did nothing (wrong target, missed wheel on phone), unreadable text, HUD covering the yard.
- Phone: performance (stutter, heat), portrait vs landscape, accidental zoom/scroll.
- Where they stopped and why (bored / done / stuck). Their own words afterwards: what was the goal, what would they do next.

## 5. Export metrics
«Тест ☰» shows: time to first action / first sale / first upgrade, cars processed, sales, active time, errors, and a warning if key events came out of order. «Экспорт JSON» downloads `scrap-empire-playtest-<run>.json`; if the phone blocks the download, the same JSON appears in the text box below (select → copy). Save one file per tester next to your notes.

Export content (anonymised, local only, no external service): `summary` (as above + funnel order) and `events` as `{n: name, ms: since run start, s: page-load index, p: props}` — no absolute timestamps, user agent or ids beyond the random run id. Times are from the run's first event (page launch after reset).

## 6. Limits
Headless checks (`npm run verify:game`) don't prove real-device performance or touch comfort — only an actual phone session does. Metric definitions (bounce, retention) are still open (`docs/ANALYTICS.md`).
