import { useStore } from 'zustand';

import { secureStorage } from '../lib/secureStorage';
import { inviteService } from '../services/inviteService';
import { createAppStore, type AppState } from './appStore';
import { createSessionStore, type SessionState } from './session';

export * from './appStore';
export * from './selectors';
export * from './session';

/** The app's single data store. Starts empty. */
export const appStore = createAppStore();

/** Who is using the app on this phone, saved in the device's secure storage. */
export const sessionStore = createSessionStore({ storage: secureStorage, invites: inviteService });

/**
 * Read from the store in a component. Select the smallest slice you need;
 * derive lists with `useMemo` so a new array is not returned on every render.
 */
export function useAppStore<T>(selector: (state: AppState) => T): T {
  return useStore(appStore, selector);
}

export function useSession<T>(selector: (state: SessionState) => T): T {
  return useStore(sessionStore, selector);
}
