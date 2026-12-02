import { BALANCE } from '../config';
import { LEDGER_CAP, WHEELS, type GameState, type LedgerEntry, type UpgradeId, type WheelId } from './types';

/**
 * Pure game rules: (state, action) → new state or a rejection. No rendering, storage or analytics here.
 * Every economic effect goes through `withTx`, which rejects an already-applied transaction id.
 */
export type Action =
  | { type: 'receiveCar' }
  | { type: 'carArrived'; carId: string }
  | { type: 'removeWheel'; carId: string; wheel: WheelId }
  | { type: 'loadPress'; carId: string }
  | { type: 'startCrush'; carId: string }
  | { type: 'completeCrush'; carId: string }
  | { type: 'sell'; txId: string }
  | { type: 'buyUpgrade'; upgrade: UpgradeId };

export type Result = { ok: true; state: GameState; tx: LedgerEntry[] } | { ok: false; reason: string };

const reject = (reason: string): Result => ({ ok: false, reason });

function withTx(s: GameState, entries: LedgerEntry[], next: GameState): Result {
  for (const e of entries) if (s.ledger.some((l) => l.id === e.id)) return reject(`duplicate transaction ${e.id}`);
  return { ok: true, state: { ...next, ledger: [...s.ledger, ...entries].slice(-LEDGER_CAP) }, tx: entries };
}

const plain = (state: GameState): Result => ({ ok: true, state, tx: [] });

export const saleValue = (s: GameState) => s.inventory.wheels * BALANCE.wheelPrice + s.inventory.bales * BALANCE.balePrice;
export const nextSaleTxId = (s: GameState) => `sale/${s.saleSeq + 1}`;

function removeWheels(s: GameState, wheels: WheelId[], now: number): Result {
  const car = s.car!;
  const entries = wheels.map((w) => ({ id: `${car.id}/${w}`, kind: 'wheel' as const, amount: 0, at: now }));
  return withTx(s, entries, {
    ...s,
    car: { ...car, wheelsRemoved: [...car.wheelsRemoved, ...wheels] },
    inventory: { ...s.inventory, wheels: s.inventory.wheels + wheels.length },
    stats: { ...s.stats, wheelsRemoved: s.stats.wheelsRemoved + wheels.length },
  });
}

export function apply(s: GameState, a: Action, now = Date.now()): Result {
  const car = s.car;
  const mine = (id: string) => car && car.id === id;
  switch (a.type) {
    case 'receiveCar': {
      if (car) return reject('yard busy');
      const seq = s.carSeq + 1;
      return plain({
        ...s,
        carSeq: seq,
        car: { id: `car-${seq}`, stage: 'arriving', wheelsRemoved: [] },
        stats: { ...s.stats, carsReceived: s.stats.carsReceived + 1 },
      });
    }
    case 'carArrived': {
      if (!mine(a.carId) || car!.stage !== 'arriving') return reject('not arriving');
      const parked: GameState = { ...s, car: { ...car!, stage: 'parked' } };
      return s.upgrades.autoWheels ? removeWheels(parked, WHEELS.filter((w) => !car!.wheelsRemoved.includes(w)), now) : plain(parked);
    }
    case 'removeWheel': {
      if (!mine(a.carId) || car!.stage !== 'parked') return reject('car not parked');
      if (!WHEELS.includes(a.wheel) || car!.wheelsRemoved.includes(a.wheel)) return reject('wheel already removed');
      return removeWheels(s, [a.wheel], now);
    }
    case 'loadPress': {
      if (!mine(a.carId) || car!.stage !== 'parked') return reject('car not parked');
      if (car!.wheelsRemoved.length < WHEELS.length) return reject('wheels still on');
      return plain({ ...s, car: { ...car!, stage: 'in_press' } });
    }
    case 'startCrush': {
      if (!mine(a.carId) || car!.stage !== 'in_press') return reject('press empty');
      return plain({ ...s, car: { ...car!, stage: 'crushing' } });
    }
    case 'completeCrush': {
      if (!mine(a.carId) || car!.stage !== 'crushing') return reject('not crushing');
      return withTx(s, [{ id: `${car!.id}/bale`, kind: 'bale', amount: 0, at: now }], {
        ...s,
        car: null,
        inventory: { ...s.inventory, bales: s.inventory.bales + 1 },
        stats: { ...s.stats, carsCrushed: s.stats.carsCrushed + 1 },
      });
    }
    case 'sell': {
      if (a.txId !== nextSaleTxId(s)) return reject(`stale sale ${a.txId}`);
      const amount = saleValue(s);
      if (amount <= 0) return reject('nothing to sell');
      return withTx(s, [{ id: a.txId, kind: 'sale', amount, at: now }], {
        ...s,
        money: s.money + amount,
        saleSeq: s.saleSeq + 1,
        inventory: { wheels: 0, bales: 0 },
        stats: { ...s.stats, sales: s.stats.sales + 1, earned: s.stats.earned + amount },
      });
    }
    case 'buyUpgrade': {
      const def = BALANCE.upgrades[a.upgrade];
      if (!def) return reject('unknown upgrade');
      if (s.upgrades[a.upgrade]) return reject('already owned');
      if (s.money < def.cost) return reject('not enough money');
      return withTx(s, [{ id: `upgrade/${a.upgrade}`, kind: 'upgrade', amount: -def.cost, at: now }], {
        ...s,
        money: s.money - def.cost,
        upgrades: { ...s.upgrades, [a.upgrade]: true },
      });
    }
  }
}

/**
 * Applied once after loading a save: an interrupted crush has granted nothing yet,
 * so it is rolled back to "car in press" and the player simply presses again.
 */
export function recoverInterrupted(s: GameState): { state: GameState; rolledBack: boolean } {
  if (s.car?.stage === 'crushing') return { state: { ...s, car: { ...s.car, stage: 'in_press' } }, rolledBack: true };
  return { state: s, rolledBack: false };
}
