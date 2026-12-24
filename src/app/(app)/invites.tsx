import { Link } from 'expo-router';
import { useState } from 'react';
import { Alert, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { colors } from '@/components/ui';
import { formatInviteCode, inviteMessage } from '@/lib/invites';
import { appUrl } from '@/services/apiBase';
import { shareText } from '@/services/shareText';
import { logOut, sessionStore, useSession } from '@/store';

export default function Invites() {
  const me = useSession((s) => s.me);
  const [copied, setCopied] = useState<string | null>(null);
  if (!me) return null;

  const share = async (code: string) => {
    const result = await shareText(inviteMessage(code, me.name, appUrl() || undefined));
    if (result !== 'dismissed') await sessionStore.getState().markInviteShared(code);
    if (result === 'copied') setCopied(code);
  };

  const leave = () => {
    const doLeave = () => logOut();
    if (Platform.OS === 'web') return void doLeave();
    Alert.alert('Log out on this phone?', "You'll need your account number to log back in.", [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Log out', style: 'destructive', onPress: doLeave },
    ]);
  };

  const left = me.invites.filter((i) => !i.sharedAt).length;

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <Text style={styles.lead}>
        Splituation is invite-only. You have {left} of {me.invites.length} invites left. Pick your people.
      </Text>

      {me.invites.map((invite) => (
        <View key={invite.code} style={styles.card}>
          <View>
            <Text style={styles.code}>{formatInviteCode(invite.code)}</Text>
            <Text style={styles.muted}>
              {copied === invite.code ? 'Copied, paste it to a friend' : invite.sharedAt ? 'Sent' : 'Not sent yet'}
            </Text>
          </View>
          <Pressable onPress={() => share(invite.code)} style={styles.shareButton} accessibilityRole="button">
            <Text style={styles.shareText}>{invite.sharedAt ? 'Send again' : 'Send'}</Text>
          </Pressable>
        </View>
      ))}

      <Text style={styles.muted}>
        Joined as {me.name} with {formatInviteCode(me.joinedWith)}
        {me.invitedBy ? `, invited by ${me.invitedBy}` : ''}.
      </Text>
      <Link href="/account" style={styles.link}>
        Back up your account
      </Link>
      <Pressable onPress={leave} accessibilityRole="button">
        <Text style={styles.leave}>Log out on this phone</Text>
      </Pressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 16, gap: 12 },
  lead: { fontSize: 16, color: colors.text, lineHeight: 22, marginBottom: 8 },
  card: {
    backgroundColor: colors.card,
    borderRadius: 12,
    padding: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  code: { fontSize: 20, fontWeight: '700', letterSpacing: 2, color: colors.text, fontVariant: ['tabular-nums'] },
  muted: { color: colors.muted, marginTop: 2 },
  shareButton: { backgroundColor: colors.primary, borderRadius: 999, paddingHorizontal: 18, paddingVertical: 10 },
  shareText: { color: '#fff', fontWeight: '600' },
  link: { color: colors.primary, fontSize: 16, fontWeight: '600', textAlign: 'center', marginTop: 24 },
  leave: { color: colors.owes, marginTop: 8, textAlign: 'center' },
});
