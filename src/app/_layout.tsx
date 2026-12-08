import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect } from 'react';

import { sessionStore, useSession } from '@/store';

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

  // Members-only screens live in (app) and guard themselves; the entry screens send members back in.
  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen name="(app)" />
      <Stack.Screen name="welcome" />
      <Stack.Screen name="join" options={{ headerShown: true, title: '', headerTransparent: true }} />
      <Stack.Screen name="invite/[code]" />
    </Stack>
  );
}
