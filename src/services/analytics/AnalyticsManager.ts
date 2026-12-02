/**
 * Local-only analytics (Phase 2.0): events go to an in-memory list and a capped localStorage ring buffer.
 * No external provider. Every method swallows its own errors — analytics can never break gameplay.
 */
export type AnalyticsEventName =
  | 'game_launched'
  | 'initial_assets_loaded'
  | 'loading_completed'
  | 'scene_ready'
  | 'first_gameplay_action'
  | 'decor_loaded'
  | 'loading_failed'
  | 'session_started'
  | 'session_heartbeat'
  | 'first_interaction'
  | 'vehicle_received'
  | 'vehicle_part_removed'
  | 'vehicle_crushed'
  | 'sale_completed'
  | 'first_sale_completed'
  | 'upgrade_purchased'
  | 'save_failed'
  | 'checkpoint_restored'
  | 'storage_unavailable'
  | 'game_error'
  | 'progress_reset';

export interface AnalyticsEvent {
  name: AnalyticsEventName;
  /** ms since epoch */
  t: number;
  session: string;
  /** Playtest run: survives reloads, replaced only by a test-mode progress reset. */
  run: string;
  props: Record<string, unknown>;
}

const KEY = 'scrap-empire.analytics.v1';
const RUN_KEY = 'scrap-empire.run.v1';
const CAP = 500;
const newId = () => Math.random().toString(36).slice(2, 10);

export class AnalyticsManager {
  readonly session = newId();
  readonly run: string;
  private events: AnalyticsEvent[] = [];
  private persist: boolean;

  constructor(persist: boolean) {
    this.persist = persist;
    let run: string | null = null;
    try {
      run = persist ? window.localStorage.getItem(RUN_KEY) : null;
    } catch {
      /* memory only */
    }
    this.run = run ?? this.storeRun(newId());
  }

  /**
   * Test-mode reset: the NEXT page load starts a new run id. This page keeps the old one, so stray
   * events fired before the reload stay in the old run. Older runs' events stay in the buffer.
   */
  rotateRun(): string {
    return this.storeRun(newId());
  }

  private storeRun(id: string): string {
    try {
      if (this.persist) window.localStorage.setItem(RUN_KEY, id);
    } catch {
      /* memory only */
    }
    return id;
  }

  track(name: AnalyticsEventName, props: Record<string, unknown> = {}) {
    try {
      const e: AnalyticsEvent = { name, t: Date.now(), session: this.session, run: this.run, props };
      this.events.push(e);
      if (this.events.length > CAP) this.events.shift();
      if (this.persist) {
        const stored: AnalyticsEvent[] = JSON.parse(window.localStorage.getItem(KEY) ?? '[]');
        stored.push(e);
        window.localStorage.setItem(KEY, JSON.stringify(stored.slice(-CAP)));
      }
    } catch {
      this.persist = false; // storage failed: keep collecting in memory only
    }
  }

  /** Events of this page load. */
  current(): AnalyticsEvent[] {
    return [...this.events];
  }

  /** Persisted events across sessions (for local inspection); falls back to this page's events. */
  stored(): AnalyticsEvent[] {
    try {
      if (!this.persist) return this.current();
      return JSON.parse(window.localStorage.getItem(KEY) ?? '[]');
    } catch {
      return this.current();
    }
  }

  /** Events of the current run (all page loads since the last reset). */
  runEvents(): AnalyticsEvent[] {
    return this.stored().filter((e) => e.run === this.run);
  }
}
