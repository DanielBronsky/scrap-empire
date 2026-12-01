/**
 * Prototype balance + yard layout (Phase 2.0). All numbers are hypotheses for playtesting —
 * tune here, never in game logic. No timer exists to stretch the session: every animation is a
 * short feedback beat for an action the player just took.
 */
export const BALANCE = {
  /** Paid per wheel at sale. */
  wheelPrice: 15,
  /** Paid per crushed-body metal bale at sale. */
  balePrice: 40,
  upgrades: {
    autoWheels: {
      cost: 150,
      title: 'Пневмогайковёрт',
      description: 'Колёса снимаются сами, как только машина встала на приёмку.',
    },
  },
} as const;

/** Feedback animation lengths, seconds. */
export const TIMING = {
  carDrive: 1.8,
  wheelFlight: 0.55,
  autoWheelStagger: 0.18,
  toPress: 1.0,
  plateDown: 1.3,
  plateUp: 0.7,
  baleSlide: 0.7,
} as const;

type V3 = [number, number, number];

/** Metres, 1 unit = 1 m. Cars drive along +X. */
export const LAYOUT = {
  gate: [-17, 0, 0] as V3,
  intake: [-6, 0, 0] as V3,
  press: [3.5, 0, 0] as V3,
  pallet: [-6, 0, 3.6] as V3,
  skip: [3.5, 0, 4.4] as V3,
  terminal: [10, 0, 2.6] as V3,
  /** Box the fixed iso camera keeps fully visible (re-fit on resize). */
  frame: { min: [-10.5, 0, -3.5] as V3, max: [11.5, 3.6, 6.5] as V3 },
} as const;

/** Press built from primitives, sized around the car body (checked at load: see scene/press.ts). */
export const PRESS = {
  bedLength: 4.6, // along X (car length 3.6 m)
  bedWidth: 3.2, // along Z (car width 2.1 m; 2.4 m clear between columns)
  bedHeight: 0.35,
  height: 4.2,
  plateIdleGap: 0.5, // clearance above the tallest car when open
  crushedHeight: 0.55, // body height after crushing
} as const;
