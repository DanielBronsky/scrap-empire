/** Authoritative, serializable game state. Never holds Three.js objects (rebuilt by the scene). */
export const WHEELS = ['wheel-front-left', 'wheel-front-right', 'wheel-back-left', 'wheel-back-right'] as const;
export type WheelId = (typeof WHEELS)[number];

/** `crushing` is the only non-durable stage: on load it rolls back to `in_press` (no reward yet). */
export const CAR_STAGES = ['arriving', 'parked', 'in_press', 'crushing'] as const;
export type CarStage = (typeof CAR_STAGES)[number];

export interface CarState {
  id: string;
  stage: CarStage;
  wheelsRemoved: WheelId[];
}

export type LedgerKind = 'wheel' | 'bale' | 'sale' | 'upgrade';
export interface LedgerEntry {
  /** Unique transaction id — a second application with the same id is rejected. */
  id: string;
  kind: LedgerKind;
  /** Money delta (0 for production of goods). */
  amount: number;
  at: number;
}

export type UpgradeId = 'autoWheels';

export interface GameState {
  money: number;
  /** Monotonic counters; transaction ids are derived from them, so ids never repeat. */
  carSeq: number;
  saleSeq: number;
  car: CarState | null;
  inventory: { wheels: number; bales: number };
  upgrades: Record<UpgradeId, boolean>;
  /** Recent economic transactions (capped); ids embed monotonic counters. */
  ledger: LedgerEntry[];
  stats: { carsReceived: number; wheelsRemoved: number; carsCrushed: number; sales: number; earned: number };
}

export const LEDGER_CAP = 200;

export function initialState(): GameState {
  return {
    money: 0,
    carSeq: 0,
    saleSeq: 0,
    car: null,
    inventory: { wheels: 0, bales: 0 },
    upgrades: { autoWheels: false },
    ledger: [],
    stats: { carsReceived: 0, wheelsRemoved: 0, carsCrushed: 0, sales: 0, earned: 0 },
  };
}
