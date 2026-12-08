import { useStore } from 'zustand';

import { createAppStore, type AppState } from './appStore';
import { SAMPLE_DATA } from './sampleData';

export * from './appStore';
export * from './selectors';

/** The app's single store. Starts with sample data until on-device storage lands. */
export const appStore = createAppStore(SAMPLE_DATA);

/**
 * Read from the store in a component. Select the smallest slice you need;
 * derive lists with `useMemo` so a new array is not returned on every render.
 */
export function useAppStore<T>(selector: (state: AppState) => T): T {
  return useStore(appStore, selector);
}
