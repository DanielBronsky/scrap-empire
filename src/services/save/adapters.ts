import type { SaveStorage } from './SaveTypes';

export class LocalStorageAdapter implements SaveStorage {
  readonly kind = 'localStorage';
  get(key: string) {
    return window.localStorage.getItem(key);
  }
  set(key: string, value: string) {
    window.localStorage.setItem(key, value);
  }
  remove(key: string) {
    window.localStorage.removeItem(key);
  }

  /** localStorage may be missing or throw (private mode, disabled storage, quota). */
  static available(): boolean {
    try {
      const k = '__scrap_empire_probe__';
      window.localStorage.setItem(k, '1');
      window.localStorage.removeItem(k);
      return true;
    } catch {
      return false;
    }
  }
}

/** Fallback when no persistent storage exists: progress lives for this page only (reported to the player). */
export class MemoryAdapter implements SaveStorage {
  readonly kind = 'memory';
  private data = new Map<string, string>();
  get(key: string) {
    return this.data.get(key) ?? null;
  }
  set(key: string, value: string) {
    this.data.set(key, value);
  }
  remove(key: string) {
    this.data.delete(key);
  }
}
