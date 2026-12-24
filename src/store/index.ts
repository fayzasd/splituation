import AsyncStorage from '@react-native-async-storage/async-storage';
import { useStore } from 'zustand';

import { secureRandom, secureRandomBytes } from '../lib/secureRandom';
import { secureStorage } from '../lib/secureStorage';
import { apiBase } from '../services/apiBase';
import { createApiClient } from '../services/apiClient';
import { createRemoteAccountService, createRemoteInviteService, createTokenStore } from '../services/remote';
import { createSync } from '../sync/sync';
import { createAppStore, type AppState } from './appStore';
import { APP_DATA_KEY, persistAppStore } from './persist';
import { createSessionStore, type SessionState } from './session';

export * from './appStore';
export * from './selectors';
export * from './session';
export { APP_DATA_KEY } from './persist';

/** The app's single data store. Starts empty, then loads what this device saved. */
export const appStore = createAppStore();

/** Load this device's saved data and keep saving it. Resolves once loaded (the app waits for it). */
export const appDataLoaded = persistAppStore(appStore, AsyncStorage).then(() => undefined);

/** The session token for the server, in the device's secure storage. */
export const tokens = createTokenStore(secureStorage);
export const api = createApiClient({ base: apiBase, token: () => tokens.get() });

/** Who is using the app on this device. Invites and accounts live on the server. */
export const sessionStore = createSessionStore({
  storage: secureStorage,
  invites: createRemoteInviteService(api, secureRandom),
  accounts: createRemoteAccountService(api, tokens),
  randomBytes: secureRandomBytes,
});

/** Shares groups with the server. Started by the members-only layout. */
export const sync = createSync({
  store: appStore,
  client: api,
  storage: AsyncStorage,
  signedIn: async () => !!(await tokens.get()),
});

/** Read the saved session; a session from before the server existed has no account there, so it starts over. */
export async function startSession() {
  await sessionStore.getState().hydrate();
  if (sessionStore.getState().status === 'in' && !(await tokens.get())) await logOut();
}

/** Log out on this device: forget the session, the token and this device's copy of the groups. */
export async function logOut() {
  await sessionStore.getState().leave();
  await tokens.clear();
  await sync.reset();
  appStore.setState({ groups: {}, expenses: {}, settlements: {}, activity: {}, recurring: {} });
  await AsyncStorage.removeItem(APP_DATA_KEY);
}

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
