import type { AnalyticsEvent, AnalyticsEventName } from './AnalyticsManager';

/** Key funnel steps in their expected order (first occurrence of each). */
const FUNNEL: AnalyticsEventName[] = [
  'game_launched',
  'loading_completed',
  'first_interaction',
  'vehicle_received',
  'vehicle_part_removed',
  'vehicle_crushed',
  'sale_completed',
  'first_sale_completed',
  'upgrade_purchased',
];
const ERRORS: AnalyticsEventName[] = ['game_error', 'save_failed', 'loading_failed'];

export interface PlaytestSummary {
  run: string;
  sessions: number;
  /** ms from the run's first event; null = not reached. */
  first: Record<string, number | null>;
  /** Funnel steps reached, in the order they first happened; `order_ok` = matches FUNNEL order. */
  funnel: string[];
  order_ok: boolean;
  cars_processed: number;
  wheels_removed: number;
  sales: number;
  earned: number;
  upgrades: number;
  /** Sum over page loads of the latest heartbeat totals. */
  active_ms: number;
  total_ms: number;
  errors: number;
  error_samples: string[];
}

/** Pure summary of one run's events (no storage, no DOM). */
export function summarize(run: string, events: AnalyticsEvent[]): PlaytestSummary {
  const ev = events.filter((e) => e.run === run).sort((a, b) => a.t - b.t);
  const t0 = ev[0]?.t ?? 0;
  const firstAt = (n: AnalyticsEventName) => {
    const e = ev.find((x) => x.name === n);
    return e ? e.t - t0 : null;
  };
  const count = (n: AnalyticsEventName) => ev.filter((e) => e.name === n).length;
  const sum = (n: AnalyticsEventName, k: string) => ev.filter((e) => e.name === n).reduce((a, e) => a + (Number(e.props[k]) || 0), 0);

  const reached = FUNNEL.filter((n) => firstAt(n) !== null);
  const funnel = [...reached].sort((a, b) => firstAt(a)! - firstAt(b)!);
  const order_ok = reached.every((n, i) => funnel[i] === n);

  const beats = new Map<string, { active: number; total: number }>();
  for (const e of ev)
    if (e.name === 'session_heartbeat') beats.set(e.session, { active: Number(e.props.active_ms) || 0, total: Number(e.props.total_ms) || 0 });
  const errs = ev.filter((e) => ERRORS.includes(e.name));

  return {
    run,
    sessions: new Set(ev.map((e) => e.session)).size,
    first: {
      interaction: firstAt('first_interaction'),
      vehicle: firstAt('vehicle_received'),
      wheel: firstAt('vehicle_part_removed'),
      crush: firstAt('vehicle_crushed'),
      sale: firstAt('sale_completed'),
      upgrade: firstAt('upgrade_purchased'),
    },
    funnel,
    order_ok,
    cars_processed: count('vehicle_crushed'),
    wheels_removed: sum('vehicle_part_removed', 'count'),
    sales: count('sale_completed'),
    earned: sum('sale_completed', 'amount'),
    upgrades: count('upgrade_purchased'),
    active_ms: [...beats.values()].reduce((a, b) => a + b.active, 0),
    total_ms: [...beats.values()].reduce((a, b) => a + b.total, 0),
    errors: errs.length,
    error_samples: errs.slice(0, 5).map((e) => `${e.name}: ${String(e.props.message ?? e.props.error ?? e.props.issues ?? '').slice(0, 120)}`),
  };
}

/**
 * Compact, anonymised export: no absolute timestamps (ms from run start), sessions as indexes,
 * no user agent / device data beyond the existing `ua_mobile` boolean.
 */
export function exportRun(run: string, events: AnalyticsEvent[]) {
  const ev = events.filter((e) => e.run === run).sort((a, b) => a.t - b.t);
  const t0 = ev[0]?.t ?? 0;
  const sessions = [...new Set(ev.map((e) => e.session))];
  return {
    format: 'scrap-empire-playtest',
    version: 1,
    summary: summarize(run, events),
    events: ev.map((e) => ({ n: e.name, ms: e.t - t0, s: sessions.indexOf(e.session), ...(Object.keys(e.props).length ? { p: e.props } : {}) })),
  };
}
