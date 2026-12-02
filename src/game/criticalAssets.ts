/**
 * Task 014: models the first interactive frame needs (no imports: also read by vite.game.config.ts to emit
 * <link rel="preload"> for them). Every gameplay object (car, pallet, skip, terminal) and what frames the camera or
 * the core view (fence; the garage is a camera zone in the desert look). Everything else is inert decor, loaded after
 * the first frame. Any saved stage needs only these (press, bales and the wheel pile are procedural / from the car).
 */
export const CRITICAL_CLASSIC = ['car', 'terminal', 'pallet', 'skip', 'fence'] as const;
export const CRITICAL_DESERT = [...CRITICAL_CLASSIC, 'garage'] as const;
