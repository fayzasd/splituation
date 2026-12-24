import type { StoreApi } from 'zustand/vanilla';

import type { ApiClient } from '../services/apiClient';
import type { AppState } from '../store/appStore';
import type { KeyValueStorage } from '../store/persist';

type Kind = 'group' | 'expense' | 'settlement' | 'activity' | 'recurring';
interface Rec {
  kind: Kind;
  id: string;
  groupId: string;
  data: unknown;
}
interface Pulled extends Rec {
  data: unknown | null;
  seq: number;
}
/** What the server last had for each record, so only real changes are sent. */
interface Meta {
  seq: number;
  shadow: Record<string, { groupId: string; json: string }>;
}

const SLICES: [Kind, 'groups' | 'expenses' | 'settlements' | 'activity' | 'recurring'][] = [
  ['group', 'groups'],
  ['expense', 'expenses'],
  ['settlement', 'settlements'],
  ['activity', 'activity'],
  ['recurring', 'recurring'],
];
const sliceOf = Object.fromEntries(SLICES) as Record<Kind, (typeof SLICES)[number][1]>;

export const SYNC_META_KEY = 'splituation.sync.v1';
const key = (kind: string, id: string) => `${kind}:${id}`;

/** Every shareable record in the store. Sample ("Try demo") groups stay on the device. */
export function collect(state: AppState): Map<string, Rec> {
  const demo = new Set(
    Object.values(state.groups)
      .filter((g) => g.demo)
      .map((g) => g.id),
  );
  const out = new Map<string, Rec>();
  for (const [kind, slice] of SLICES) {
    for (const item of Object.values(state[slice]) as { id: string; groupId?: string }[]) {
      const groupId = kind === 'group' ? item.id : item.groupId!;
      if (!groupId || demo.has(groupId)) continue;
      out.set(key(kind, item.id), { kind, id: item.id, groupId, data: item });
    }
  }
  return out;
}

/**
 * Keeps this device's store and the server in step: sends what changed here, then fetches what
 * changed elsewhere. Last write wins per record (an expense, a payment, a group's member list).
 */
export function createSync({
  store,
  client,
  storage,
  signedIn,
}: {
  store: StoreApi<AppState>;
  client: ApiClient;
  storage: KeyValueStorage;
  signedIn: () => Promise<boolean>;
}) {
  let meta: Meta = { seq: 0, shadow: {} };
  let loaded = false;
  let running: Promise<void> | null = null;
  let again = false;
  let applying = false;

  const load = async () => {
    if (loaded) return;
    loaded = true;
    try {
      const raw = await storage.getItem(SYNC_META_KEY);
      if (raw) meta = JSON.parse(raw) as Meta;
    } catch {
      meta = { seq: 0, shadow: {} };
    }
  };
  const saveMeta = () => storage.setItem(SYNC_META_KEY, JSON.stringify(meta)).catch(() => {});

  const push = async () => {
    const now = collect(store.getState());
    const changes: Rec[] = [];
    for (const [k, r] of now) if (meta.shadow[k]?.json !== JSON.stringify(r.data)) changes.push(r);
    for (const [k, s] of Object.entries(meta.shadow)) {
      if (!now.has(k)) {
        const [kind, ...rest] = k.split(':');
        changes.push({ kind: kind as Kind, id: rest.join(':'), groupId: s.groupId, data: null });
      }
    }
    for (let i = 0; i < changes.length; i += 200) {
      const batch = changes.slice(i, i + 200);
      await client.post('sync', { changes: batch });
      for (const c of batch) {
        const k = key(c.kind, c.id);
        if (c.data === null) delete meta.shadow[k];
        else meta.shadow[k] = { groupId: c.groupId, json: JSON.stringify(c.data) };
      }
    }
  };

  const pull = async () => {
    const { records, seq } = await client.get<{ records: Pulled[]; seq: number }>(`sync?since=${meta.seq}`);
    if (records.length) {
      const next: Partial<Record<(typeof SLICES)[number][1], Record<string, unknown>>> = {};
      const state = store.getState();
      for (const r of records) {
        const slice = sliceOf[r.kind];
        if (!slice) continue;
        const map = (next[slice] ??= { ...(state[slice] as Record<string, unknown>) });
        const k = key(r.kind, r.id);
        if (r.data === null) {
          delete map[r.id];
          delete meta.shadow[k];
        } else {
          map[r.id] = r.data;
          meta.shadow[k] = { groupId: r.groupId, json: JSON.stringify(r.data) };
        }
      }
      applying = true;
      try {
        store.setState(next as Partial<AppState>);
      } finally {
        applying = false;
      }
    }
    meta.seq = seq;
  };

  const once = async () => {
    await load();
    if (!(await signedIn())) return;
    await push();
    await pull();
    await saveMeta();
  };

  /** Sync now. Calls while one is running fold into a single follow-up run. */
  const sync = (): Promise<void> => {
    if (running) {
      again = true;
      return running;
    }
    running = once()
      .catch(() => {}) // offline or signed out: try again on the next change or tick
      .finally(() => {
        running = null;
        if (again) {
          again = false;
          void sync();
        }
      });
    return running;
  };

  return {
    sync,
    /** Sync on local changes (after a short pause) and every `everyMs`. Returns stop. */
    start(everyMs = 15000) {
      let timer: ReturnType<typeof setTimeout> | undefined;
      const unsubscribe = store.subscribe(() => {
        if (applying) return;
        clearTimeout(timer);
        timer = setTimeout(() => void sync(), 600);
      });
      const tick = setInterval(() => void sync(), everyMs);
      void sync();
      return () => {
        unsubscribe();
        clearTimeout(timer);
        clearInterval(tick);
      };
    },
    /** Forget what was synced (on log out), so the next account starts clean. */
    async reset() {
      meta = { seq: 0, shadow: {} };
      loaded = true;
      await saveMeta();
    },
  };
}

export type Sync = ReturnType<typeof createSync>;
