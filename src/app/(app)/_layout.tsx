import { Redirect, Stack } from 'expo-router';
import { useEffect } from 'react';

import { theme } from '@/components/theme';
import { sync, useSession } from '@/store';

/** Everything in here is for members only. Anyone else is sent to the invite screen. */
export default function MembersLayout() {
  const isIn = useSession((s) => s.status === 'in');
  // Keep this device's groups in step with everyone else's while signed in.
  useEffect(() => (isIn ? sync.start() : undefined), [isIn]);
  if (!isIn) return <Redirect href="/welcome" />;

  return (
    <Stack
      screenOptions={{
        headerShadowVisible: false,
        headerTintColor: theme.ink,
        headerTitleStyle: { fontWeight: '800' },
        contentStyle: { backgroundColor: theme.bg },
      }}
    >
      <Stack.Screen name="index" options={{ headerShown: false }} />
      <Stack.Screen name="new-group" options={{ title: 'New group', presentation: 'modal' }} />
      <Stack.Screen name="add-expense" options={{ title: 'Add expense', presentation: 'modal' }} />
      <Stack.Screen name="settings" options={{ title: 'Settings' }} />
      <Stack.Screen name="invites" options={{ title: 'Your invites' }} />
      <Stack.Screen name="account" options={{ title: 'Back up your account' }} />
      <Stack.Screen name="group/[id]/index" options={{ title: '' }} />
      <Stack.Screen name="group/[id]/add-expense" options={{ title: 'Add expense', presentation: 'modal' }} />
      <Stack.Screen name="group/[id]/settle" options={{ title: 'Record a payment', presentation: 'modal' }} />
      <Stack.Screen name="group/[id]/expense/[expenseId]/index" options={{ title: '' }} />
      <Stack.Screen
        name="group/[id]/expense/[expenseId]/edit"
        options={{ title: 'Edit expense', presentation: 'modal' }}
      />
      <Stack.Screen name="group/[id]/member/[memberId]" options={{ title: 'Log' }} />
    </Stack>
  );
}
