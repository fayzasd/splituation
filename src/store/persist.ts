import type { StoreApi } from 'zustand/vanilla';

import type { AppData, AppState } from './appStore';

/** Somewhere to keep a string between launches (AsyncStorage on phones, localStorage on the web). */
export interface KeyValueStorage {
  getItem(key: string): Promise<string | null>;
  setItem(key: string, value: string): Promise<void>;
}

export const APP_DATA_KEY = 'splituation.data.v1';
const DATA_KEYS: (keyof AppData)[] = ['groups', 'expenses', 'settlements', 'activity', 'recurring'];

const pick = (s: AppState): AppData => Object.fromEntries(DATA_KEYS.map((k) => [k, s[k]])) as unknown as AppData;

/**
 * Load saved groups, expenses and history into the store, then save again whenever they change.
 * Saving waits `delayMs` so a burst of changes is written once. A broken save is ignored rather
 * than wiping the store. Returns a function that stops saving.
 */
export async function persistAppStore(
  store: StoreApi<AppState>,
  storage: KeyValueStorage,
  { key = APP_DATA_KEY, delayMs = 300 }: { key?: string; delayMs?: number } = {},
): Promise<() => void> {
  try {
    const raw = await storage.getItem(key);
    if (raw) {
      const saved = JSON.parse(raw) as Partial<AppData>;
      const data: Partial<AppData> = {};
      for (const k of DATA_KEYS) if (saved[k] && typeof saved[k] === 'object') Object.assign(data, { [k]: saved[k] });
      store.setState(data);
    }
  } catch {
    // Unreadable save: start empty but don't overwrite it until something changes.
  }

  let timer: ReturnType<typeof setTimeout> | undefined;
  let last = JSON.stringify(pick(store.getState()));
  const write = () => {
    timer = undefined;
    const next = JSON.stringify(pick(store.getState()));
    if (next === last) return;
    last = next;
    storage.setItem(key, next).catch(() => {});
  };
  const unsubscribe = store.subscribe(() => {
    if (timer === undefined) timer = setTimeout(write, delayMs);
  });
  return () => {
    unsubscribe();
    if (timer !== undefined) {
      clearTimeout(timer);
      write();
    }
  };
}
