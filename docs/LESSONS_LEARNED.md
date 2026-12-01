# Lessons learned (Bumper Logic) and Scrap Empire targets

## A. Historical facts — Bumper Logic
Reported metrics from **different testing periods**; not independently verified, not current.

| Metric | Result |
|---|---:|
| Bounce rate | 76% |
| Day 1 retention | 0.85% |
| Avg play time (before gameplay improvements) | 3:15 |
| Playgama Sandbox target | 5:00 |
| Positive ratings | ~82% |
| First ad (before AdFix) | 51 s |
| Ad interval (before AdFix) | 45 s |
| Players leaving after an ad | 47.4% |

v0.4.0 (after gameplay + ad changes): avg play time 4:34; qualifying plays 660/100; ad shows per play 1.20/0.30.
Play-time gain coincided with several changes — **do not attribute it to any single change**.

Platform outcomes: rejected by CrazyGames and GameMonetize. Later (per developer): **GameMonetize approved Bumper Logic 30.11.2026** after rework; moderator remark: "ads must show after game load, quick play button also add" — remark about that game, applies to GameMonetize only (see `ADVERTISING.md`). GameMonetize stated: fully AI-generated games are not accepted; quality is judged regardless of method; repeated low-quality/AI submissions may lead to account suspension.

Problems observed: low retention, shallow/repetitive gameplay, early and frequent ads, lost saves / unexpected restarts on mobile, moderation rejections, high AI token use (Blender MCP modelling).

## B. Lessons (permanent)
- Hundreds of levels ≠ engaging gameplay. Positive ratings ≠ retention. Visuals alone ≠ success.
- Repetitive mechanics lose players. Early/frequent ads hurt retention.
- Lost progress destroys trust.
- Validate the core loop before producing content.
- Don't buy traffic before retention is validated.
- Repeated low-quality submissions can damage the developer account.

## C. Scrap Empire hypotheses / aspirational targets (not facts, not platform rules)
Each metric must be precisely defined (see `ANALYTICS.md`) before data is collected.

| Metric | Target |
|---|---:|
| Avg play time | 15–30 min |
| Bounce rate | < 35% |
| Day 1 retention | > 15% |
| Leaving after an ad | < 15% |
| Positive ratings | > 90% |

Achieve via genuine engagement only — no forced waiting, fake timers, automatic interactions or misleading analytics.
