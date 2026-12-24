import { describe, expect, it } from 'vitest';

import { createAppStore } from './appStore';
import { APP_DATA_KEY, persistAppStore, type KeyValueStorage } from './persist';

const memory = (initial: Record<string, string> = {}) => {
  const data = { ...initial };
  const storage: KeyValueStorage = {
    getItem: async (k) => data[k] ?? null,
    setItem: async (k, v) => {
      data[k] = v;
    },
  };
  return { data, storage };
};

describe('persistAppStore', () => {
  it('saves changes and loads them into a fresh store', async () => {
    const { data, storage } = memory();
    const first = createAppStore();
    const stop = await persistAppStore(first, storage, { delayMs: 0 });
    const groupId = first.getState().addGroup({ name: 'Flat', memberNames: ['Sara'] });
    stop(); // flushes the pending save
    expect(JSON.parse(data[APP_DATA_KEY]).groups[groupId].name).toBe('Flat');

    const second = createAppStore();
    await persistAppStore(second, storage);
    expect(second.getState().groups[groupId].name).toBe('Flat');
    expect(typeof second.getState().addExpense).toBe('function');
  });

  it('starts empty and keeps the broken save when it cannot be read', async () => {
    const { data, storage } = memory({ [APP_DATA_KEY]: '{not json' });
    const store = createAppStore();
    const stop = await persistAppStore(store, storage, { delayMs: 0 });
    expect(store.getState().groups).toEqual({});
    stop();
    expect(data[APP_DATA_KEY]).toBe('{not json');
  });
});
