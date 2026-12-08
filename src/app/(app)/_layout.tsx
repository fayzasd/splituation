import { Redirect, Stack } from 'expo-router';

import { useSession } from '@/store';

/** Everything in here is for members only. Anyone else is sent to the invite screen. */
export default function MembersLayout() {
  const isIn = useSession((s) => s.status === 'in');
  if (!isIn) return <Redirect href="/welcome" />;

  return (
    <Stack>
      <Stack.Screen name="index" options={{ title: 'Groups', headerBackVisible: false, headerLeft: () => null }} />
      <Stack.Screen name="invites" options={{ title: 'Your invites' }} />
      <Stack.Screen name="account" options={{ title: 'Back up your account' }} />
      <Stack.Screen name="group/[id]/index" options={{ title: '' }} />
      <Stack.Screen name="group/[id]/add-expense" options={{ title: 'Add expense', presentation: 'modal' }} />
    </Stack>
  );
}
