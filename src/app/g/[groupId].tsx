import { Redirect, router, Stack, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { groupIcon } from '@/components/theme';
import { Avatar, Button, IconTile, theme, type } from '@/components/ui';
import { pendingGroup } from '@/services/pendingGroup';
import { api, appStore, sync, useAppStore, useSession } from '@/store';

/**
 * Opened from a group link (https://…/g/<groupId>?t=<token>). Signed-in people join the group and
 * pick which spot is theirs. Anyone else is asked to get in with an invite first; the link waits.
 */
export default function GroupLink() {
  const { groupId, t } = useLocalSearchParams<{ groupId: string; t?: string }>();
  const status = useSession((s) => s.status);
  const me = useSession((s) => s.me);
  const group = useAppStore((s) => s.groups[groupId]);
  const [preview, setPreview] = useState<{ name: string; people: number } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [step, setStep] = useState<'ask' | 'joining' | 'pick'>('ask');

  useEffect(() => {
    api
      .get<{ name: string; people: number }>(`groups/preview?groupId=${encodeURIComponent(groupId)}&t=${t ?? ''}`)
      .then(setPreview)
      .catch(() => setError("This group link doesn't work any more. Ask for a new one."));
  }, [groupId, t]);

  const mine = group?.members.find((m) => m.personId === me?.id);
  if (status === 'in' && mine && step !== 'pick')
    return <Redirect href={{ pathname: '/group/[id]', params: { id: groupId } }} />;

  const join = async () => {
    setStep('joining');
    setError(null);
    try {
      await api.post('groups/join', { groupId, t });
      await sync.sync();
      if (!appStore.getState().groups[groupId]) throw new Error('missing');
      setStep('pick');
    } catch {
      setStep('ask');
      setError("Couldn't join. Check your connection and try again.");
    }
  };

  const takeSpot = async (memberId: string | null) => {
    if (!me) return;
    try {
      const s = appStore.getState();
      const id = memberId ?? s.addMember(groupId, me.name);
      s.claimMember(groupId, id, me.id);
      await sync.sync();
      router.replace({ pathname: '/group/[id]', params: { id: groupId } });
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Something went wrong.');
    }
  };

  const signIn = async () => {
    await pendingGroup.set(groupId, t ?? '');
    router.replace('/welcome');
  };

  const open = group?.members.filter((m) => !m.personId && !m.leftAt) ?? [];

  return (
    <ScrollView style={{ backgroundColor: theme.bg }} contentContainerStyle={styles.container}>
      <Stack.Screen options={{ headerShown: false }} />
      <IconTile icon={groupIcon(preview?.name ?? group?.name ?? '')} size={72} tinted />
      <Text style={[type.labelMd, { color: theme.sub }]}>You're invited to</Text>
      <Text style={[type.displayLgMobile, { color: theme.ink, textAlign: 'center' }]}>
        {preview?.name ?? group?.name ?? ' '}
      </Text>
      {preview && <Text style={[type.bodySm, { color: theme.sub }]}>{preview.people} people in this group</Text>}

      {step === 'pick' ? (
        <View style={styles.pick}>
          <Text style={[type.titleLg, { color: theme.ink }]}>Which one is you?</Text>
          {open.map((m) => (
            <Pressable key={m.id} onPress={() => takeSpot(m.id)} style={styles.spot} accessibilityRole="button">
              <Avatar name={m.name} size={36} />
              <Text style={[type.titleMd, { color: theme.ink, flex: 1 }]}>{m.name}</Text>
            </Pressable>
          ))}
          <Button label="I'm not on the list" variant="outline" onPress={() => takeSpot(null)} />
        </View>
      ) : status === 'in' ? (
        <View style={styles.actions}>
          {step === 'joining' ? (
            <ActivityIndicator color={theme.accent} />
          ) : (
            <Button label="Join group" onPress={join} />
          )}
        </View>
      ) : (
        <View style={styles.actions}>
          <Text style={[type.bodySm, { color: theme.sub, textAlign: 'center' }]}>
            Splituation is invite-only. Get in with a personal invite from a friend, and this group will be waiting.
          </Text>
          <Button label="I have an invite" onPress={signIn} />
        </View>
      )}
      {error && <Text style={[type.bodySm, { color: theme.red, textAlign: 'center' }]}>{error}</Text>}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flexGrow: 1,
    padding: theme.space.xl,
    gap: theme.space.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actions: { alignSelf: 'stretch', gap: theme.space.md, marginTop: theme.space.lg },
  pick: { alignSelf: 'stretch', gap: theme.space.sm, marginTop: theme.space.lg },
  spot: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.space.md,
    padding: theme.space.md,
    borderRadius: theme.radius.md,
    backgroundColor: theme.card,
    borderWidth: 1,
    borderColor: theme.line,
  },
});
