import type { AnalyticsManager } from './AnalyticsManager';

/**
 * Active-play time: counted only while the tab is visible AND the player interacted recently
 * or a game operation they started is still running. An open tab alone is not play.
 * The final event may never arrive, so heartbeats carry the running totals.
 */
export class SessionTracker {
  activeMs = 0;
  totalMs = 0;
  interactions = 0;
  private last = performance.now();
  private lastInteraction = -Infinity;
  private timer = 0;
  private sinceBeat = 0;

  constructor(
    private analytics: AnalyticsManager,
    private busy: () => boolean,
    private opts = { tickMs: 5000, idleMs: 60000, heartbeatMs: 30000 },
  ) {}

  start() {
    this.analytics.track('session_started', {});
    this.timer = window.setInterval(() => this.tick(), this.opts.tickMs);
    document.addEventListener('visibilitychange', this.onVisibility);
  }

  interaction() {
    this.interactions++;
    this.lastInteraction = performance.now();
  }

  private onVisibility = () => {
    this.tick();
    if (document.visibilityState === 'hidden') this.beat('hidden');
  };

  tick() {
    try {
      const now = performance.now();
      const dt = Math.min(now - this.last, this.opts.tickMs * 2);
      this.last = now;
      this.totalMs += dt;
      const visible = document.visibilityState === 'visible';
      if (visible && (now - this.lastInteraction < this.opts.idleMs || this.busy())) this.activeMs += dt;
      this.sinceBeat += dt;
      if (this.sinceBeat >= this.opts.heartbeatMs) this.beat('interval');
    } catch {
      /* never affects gameplay */
    }
  }

  /** Up-to-date totals as a heartbeat (e.g. right before a metrics export). */
  flush(reason: string) {
    this.tick();
    this.beat(reason);
  }

  private beat(reason: string) {
    this.sinceBeat = 0;
    this.analytics.track('session_heartbeat', {
      reason,
      active_ms: Math.round(this.activeMs),
      total_ms: Math.round(this.totalMs),
      interactions: this.interactions,
    });
  }

  stop() {
    clearInterval(this.timer);
    document.removeEventListener('visibilitychange', this.onVisibility);
  }
}
