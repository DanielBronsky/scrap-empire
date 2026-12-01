# Game design

Status: **design hypotheses — nothing implemented, all timings to be validated by playtesting.**

## Core loop
Receive vehicle → inspect → dismantle valuable parts → crush body → recycle materials → sell → buy equipment → automate → expand.

Philosophy: **automate the work the player previously did manually.**
Pillars: **Destruction** (satisfying dismantling/crushing/recycling) · **Automation** (build/optimize production) · **Progression** (small yard → industrial empire).

Not a generic idle clicker. Every major upgrade adds ≥1 of: new mechanic, equipment, production process, strategic decision, resource, interaction, automation capability, or visible environment change. Avoid progression made only of % bonuses. Quality over content quantity.

## Progression (hypothesis)
| Time | Content |
|---|---|
| 0–5 min | First vehicle, inspect condition, remove valuable parts, sell, first money, first satisfying destruction |
| 5–15 min | Mechanical equipment, hydraulic crusher, vehicle transport, first employee/automation, less manual repetition |
| 15–30 min | Conveyors, material sorting, multiple resources, automated chains, placement decisions |
| 30–60+ min | Yard expansion, industrial contracts, logistics, recycling tech, smelting & manufacturing, multi-system optimization |

Don't implement later stages before the opening experience is validated.

## First-time user experience
- Minimal loading; no intro screens, forced registration or long text tutorials.
- Teach through interaction; give control immediately; clear visual feedback; obvious next objective; gradual complexity; minimal UI; no waiting; no repetitive clicking.

Design targets (don't override gameplay quality):
- First meaningful interaction ≤ 10 s after gameplay is available.
- First reward in 30–60 s.
- First satisfying destruction within 2 min.
- First meaningful upgrade within 5 min.

## Implementation notes
- Hydraulic press etc.: assemble from existing human-made parts + primitives; animate via transforms.
- No real-time metal deformation physics until justified; use predefined visual states / component transforms.
- Vehicle component removability depends on actual model hierarchy (see `ASSET_CREDITS.md` / manifest `hasComponents`) — verify per model.
