import { SAVE_FORMAT, SAVE_VERSION, type LoadResult, type SaveEnvelope, type SaveStorage } from './SaveTypes';

/** FNV-1a 32-bit — corruption detection, not security. */
export function checksum(text: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(16).padStart(8, '0');
}

export interface SaveManagerOptions<S> {
  storage: SaveStorage;
  key: string;
  /** Returns a list of problems; empty = valid. Must reject anything the game can't run with. */
  validate(state: unknown): string[];
  /** Upgrades an older state version to the current one (identity for v1). */
  migrate?: (state: unknown, fromVersion: number) => unknown;
  createDefault(): S;
  onEvent?(name: 'save_completed' | 'save_failed' | 'checkpoint_restored', props: Record<string, unknown>): void;
}

/**
 * Versioned save with a validated backup.
 * - write: new data is validated before writing; the previous main copy is moved to backup only if it is valid.
 * - load: main → backup → new game. A corrupt main is never used and never copied over the backup.
 */
export class SaveManager<S> {
  private seq = 0;
  private lastWritten = '';
  /** Set by reset(): nothing more is written by this page (it reloads into a fresh game). */
  private locked = false;
  constructor(private o: SaveManagerOptions<S>) {}

  get backupKey() {
    return this.o.key + '.backup';
  }

  private parse(raw: string | null): { state: S; seq: number } | string {
    if (raw === null) return 'missing';
    let env: SaveEnvelope<unknown>;
    try {
      env = JSON.parse(raw);
    } catch {
      return 'not JSON';
    }
    if (!env || env.format !== SAVE_FORMAT) return 'wrong format';
    if (typeof env.version !== 'number' || env.version > SAVE_VERSION) return `unsupported version ${env.version}`;
    if (checksum(JSON.stringify(env.state)) !== env.checksum) return 'checksum mismatch';
    const state = env.version < SAVE_VERSION && this.o.migrate ? this.o.migrate(env.state, env.version) : env.state;
    const problems = this.o.validate(state);
    if (problems.length) return 'invalid: ' + problems.slice(0, 3).join('; ');
    return { state: state as S, seq: typeof env.seq === 'number' ? env.seq : 0 };
  }

  load(): LoadResult<S> {
    const issues: string[] = [];
    let main: ReturnType<SaveManager<S>['parse']>;
    let backup: ReturnType<SaveManager<S>['parse']>;
    try {
      main = this.parse(this.o.storage.get(this.o.key));
      backup = typeof main === 'string' ? this.parse(this.o.storage.get(this.backupKey)) : 'unused';
    } catch (e) {
      main = backup = `storage read failed: ${String(e)}`;
    }
    if (typeof main !== 'string') {
      this.seq = main.seq;
      return { state: main.state, source: 'main', issues, seq: main.seq };
    }
    if (main !== 'missing') {
      issues.push(`main: ${main}`);
      // Keep the unreadable copy for inspection; it will be replaced by the next valid save.
      try {
        const raw = this.o.storage.get(this.o.key);
        if (raw !== null) this.o.storage.set(this.o.key + '.corrupt', raw);
      } catch {
        /* storage unreadable */
      }
    }
    if (typeof backup !== 'string') {
      this.seq = backup.seq;
      this.o.onEvent?.('checkpoint_restored', { reason: main, seq: backup.seq });
      return { state: backup.state, source: 'backup', issues, seq: backup.seq };
    }
    if (backup !== 'missing' && backup !== 'unused') issues.push(`backup: ${backup}`);
    return { state: this.o.createDefault(), source: 'new', issues, seq: 0 };
  }

  /**
   * Test-mode reset: deletes main, backup and the kept corrupt copy (only this save's own keys) and
   * blocks further writes from this page, so a pending save (e.g. on tab hide) can't bring old data back.
   */
  reset(): boolean {
    this.locked = true;
    try {
      for (const k of [this.o.key, this.backupKey, this.o.key + '.corrupt']) this.o.storage.remove(k);
      return true;
    } catch (e) {
      this.o.onEvent?.('save_failed', { reason: 'reset', error: String(e) });
      return false;
    }
  }

  /** Returns true when written. Never writes state that fails validation. */
  save(state: S, reason: string): boolean {
    if (this.locked) return false;
    try {
      const body = JSON.stringify(state);
      if (body === this.lastWritten) return true;
      const problems = this.o.validate(JSON.parse(body));
      if (problems.length) throw new Error('refusing to save invalid state: ' + problems.join('; '));
      const env: SaveEnvelope<S> = {
        format: SAVE_FORMAT,
        version: SAVE_VERSION,
        seq: this.seq + 1,
        savedAt: Date.now(),
        checksum: checksum(body),
        state: JSON.parse(body),
      };
      const prev = this.o.storage.get(this.o.key);
      if (prev !== null && typeof this.parse(prev) !== 'string') this.o.storage.set(this.backupKey, prev);
      this.o.storage.set(this.o.key, JSON.stringify(env));
      this.seq = env.seq;
      this.lastWritten = body;
      this.o.onEvent?.('save_completed', { reason, seq: env.seq });
      return true;
    } catch (e) {
      this.o.onEvent?.('save_failed', { reason, error: e instanceof Error ? e.message : String(e) });
      return false;
    }
  }
}
