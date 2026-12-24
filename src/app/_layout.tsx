import { AfacadFlux_700Bold, AfacadFlux_800ExtraBold } from '@expo-google-fonts/afacad-flux';
import {
  InstrumentSans_400Regular,
  InstrumentSans_500Medium,
  InstrumentSans_600SemiBold,
  InstrumentSans_700Bold,
} from '@expo-google-fonts/instrument-sans';
import { SourceCodePro_600SemiBold } from '@expo-google-fonts/source-code-pro';
import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect, useState } from 'react';

import { entry } from '@/components/entry';
import { appDataLoaded, startSession, useSession } from '@/store';

/** A see-through header with just a light back arrow, for the dark entry screens. */
const entryHeader = { headerShown: true, title: '', headerTransparent: true, headerTintColor: entry.text };

// Keep the splash screen up until we know whether this person is already in.
SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const status = useSession((s) => s.status);
  const [dataLoaded, setDataLoaded] = useState(false);
  const [fontsLoaded, fontError] = useFonts({
    AfacadFlux_700Bold,
    AfacadFlux_800ExtraBold,
    InstrumentSans_400Regular,
    InstrumentSans_500Medium,
    InstrumentSans_600SemiBold,
    InstrumentSans_700Bold,
    SourceCodePro_600SemiBold,
  });
  // If a font fails to load, carry on with the system font rather than hang on the splash screen.
  const ready = status !== 'loading' && dataLoaded && (fontsLoaded || !!fontError);

  useEffect(() => {
    startSession();
    appDataLoaded.finally(() => setDataLoaded(true));
  }, []);

  useEffect(() => {
    if (ready) SplashScreen.hideAsync();
  }, [ready]);

  if (!ready) return null;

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
      <Stack.Screen name="g/[groupId]" />
    </Stack>
  );
}
