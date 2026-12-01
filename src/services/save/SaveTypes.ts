export const SAVE_FORMAT = 'scrap-empire-save';
export const SAVE_VERSION = 1;

/** Stored envelope. `checksum` covers the JSON of `state`; a mismatch means corruption. */
export interface SaveEnvelope<S> {
  format: typeof SAVE_FORMAT;
  version: number;
  /** Increments on every write; lets us tell main/backup apart. */
  seq: number;
  savedAt: number;
  checksum: string;
  state: S;
}

export type LoadSource = 'main' | 'backup' | 'new';
export interface LoadResult<S> {
  state: S;
  source: LoadSource;
  /** Why main (or backup) was rejected; empty when main loaded cleanly. */
  issues: string[];
  seq: number;
}

/** Key/value storage adapter (LocalStorage now; IndexedDB/platform storage later). */
export interface SaveStorage {
  readonly kind: string;
  get(key: string): string | null;
  set(key: string, value: string): void;
  remove(key: string): void;
}
