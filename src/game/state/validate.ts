import { CAR_STAGES, WHEELS, type GameState } from './types';

const isInt = (v: unknown) => typeof v === 'number' && Number.isInteger(v) && v >= 0;

/** Full structural check of a loaded/saved state. Returns problems; empty = valid. */
export function validateState(x: unknown): string[] {
  const p: string[] = [];
  const s = x as GameState;
  if (!s || typeof s !== 'object') return ['not an object'];
  if (!isInt(s.money)) p.push('money');
  if (!isInt(s.carSeq) || !isInt(s.saleSeq)) p.push('counters');
  if (!s.inventory || !isInt(s.inventory.wheels) || !isInt(s.inventory.bales)) p.push('inventory');
  if (!s.upgrades || typeof s.upgrades.autoWheels !== 'boolean') p.push('upgrades');
  if (!Array.isArray(s.ledger) || s.ledger.some((e) => !e || typeof e.id !== 'string' || typeof e.amount !== 'number')) p.push('ledger');
  else if (new Set(s.ledger.map((e) => e.id)).size !== s.ledger.length) p.push('ledger duplicates');
  const st = s.stats;
  if (!st || !['carsReceived', 'wheelsRemoved', 'carsCrushed', 'sales', 'earned'].every((k) => isInt((st as unknown as Record<string, unknown>)[k])))
    p.push('stats');
  if (s.car !== null) {
    const c = s.car;
    if (!c || typeof c.id !== 'string' || !CAR_STAGES.includes(c.stage)) p.push('car');
    else if (!Array.isArray(c.wheelsRemoved) || c.wheelsRemoved.some((w) => !WHEELS.includes(w)) || new Set(c.wheelsRemoved).size !== c.wheelsRemoved.length)
      p.push('car wheels');
    else if ((c.stage === 'in_press' || c.stage === 'crushing') && c.wheelsRemoved.length !== WHEELS.length) p.push('car in press with wheels');
    if (c && c.id !== `car-${s.carSeq}`) p.push('car id/counter mismatch');
  }
  return p;
}
