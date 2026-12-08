import { Redirect, useLocalSearchParams } from 'expo-router';

import { useSession } from '@/store';

/** Opened from an invite link: splituation://invite/ABCDEFGH */
export default function InviteLink() {
  const { code } = useLocalSearchParams<{ code: string }>();
  const isIn = useSession((s) => s.status === 'in');
  if (isIn) return <Redirect href="/" />;
  return <Redirect href={{ pathname: '/welcome', params: { code } }} />;
}
