import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect } from 'react';

import { entry } from '@/components/entry';
import { sessionStore, useSession } from '@/store';

/** A see-through header with just a light back arrow, for the dark entry screens. */
const entryHeader = { headerShown: true, title: '', headerTransparent: true, headerTintColor: entry.text };

// Keep the splash screen up until we know whether this person is already in.
SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const status = useSession((s) => s.status);

  useEffect(() => {
    sessionStore.getState().hydrate();
  }, []);

  useEffect(() => {
    if (status !== 'loading') SplashScreen.hideAsync();
  }, [status]);

  if (status === 'loading') return null;

  // Members-only screens live in (app) and send anyone else to /welcome.
  // Entry screens don't redirect on sign-in themselves: they stay mounted under the next screen,
  // and a redirect there would cut the flow short.
  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen name="(app)" />
      <Stack.Screen name="welcome" />
      <Stack.Screen name="join" options={entryHeader} />
      <Stack.Screen name="login" options={entryHeader} />
      <Stack.Screen name="invite/[code]" />
    </Stack>
  );
}
