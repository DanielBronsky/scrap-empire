# Quality checklist

Testing from early development: unit, integration, browser tests as appropriate. No test framework is installed yet — choose one only after inspecting deps and getting approval.

## Test priorities
- **Economy:** purchases, sales, consumption, production, inventory limits, invalid + duplicate transactions, balance consistency.
- **Save:** normal save/load, refresh, corrupted/missing/interrupted saves, migrations, storage unavailable, backup recovery, no duplicate rewards after restore.
- **Ads:** success, unavailable, SDK failure, duplicate/missing callbacks, timeout, pause/resume, reward completion, duplicate reward protection, refresh during ad, save restore after ad.
- **Gameplay:** tutorial, delivery, inspection, dismantling, destruction, purchases, placement, production chains, resource transfers, automation, unlocks.
- **Browsers:** desktop + mobile, touch, resize, background suspension, WebGL context loss, session restore, platform iframe.

## Pre-submission gate (every platform)
- [ ] Current official platform requirements verified
- [ ] SDK integration verified
- [ ] Ad behavior verified (`ADVERTISING.md`)
- [ ] Save reliability verified (`SAVE_SYSTEM.md`)
- [ ] Mobile compatibility verified
- [ ] Gameplay quality verified by independent playtesting
- [ ] Loading performance verified
- [ ] Asset licenses + provenance verified (`ASSET_CREDITS.md`)
- [ ] Audio behavior verified
- [ ] Error handling + stability verified
- [ ] Genuine engagement/retention analyzed

Rules: don't resubmit unpolished builds; platforms are not QA; promo images from real gameplay renders; never misrepresent the game or how it was made. Human-made graphics alone don't guarantee acceptance.
