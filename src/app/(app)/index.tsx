import { Link, Stack } from 'expo-router';
import { useMemo, useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';

import { colors } from '@/components/ui';
import { formatMoney } from '@/lib/balances';
import { groupTotal, shouldNudgeBackup, useAppStore, useSession } from '@/store';

export default function GroupsScreen() {
  const groups = useAppStore((s) => s.groups);
  const expenses = useAppStore((s) => s.expenses);
  const settlements = useAppStore((s) => s.settlements);
  const me = useSession((s) => s.me);
  const invitesLeft = me?.invites.filter((i) => !i.sharedAt).length ?? 0;
  const [nudgeHidden, setNudgeHidden] = useState(false);
  const showNudge = !nudgeHidden && shouldNudgeBackup(me, Object.keys(groups).length);

  const rows = useMemo(
    () =>
      Object.values(groups)
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
        .map((g) => ({ group: g, total: groupTotal({ groups, expenses, settlements }, g.id) })),
    [groups, expenses, settlements],
  );

  return (
    <>
      <Stack.Screen
        options={{
          headerRight: () => (
            <Link href="/invites" style={styles.headerLink}>
              Invites{invitesLeft > 0 ? ` (${invitesLeft})` : ''}
            </Link>
          ),
        }}
      />
      <FlatList
        contentContainerStyle={styles.container}
        data={rows}
        keyExtractor={(r) => r.group.id}
        ListHeaderComponent={
          <View style={{ gap: 12 }}>
            {me && <Text style={styles.hello}>Hi {me.name}</Text>}
            {showNudge && (
              <View style={styles.nudge}>
                <Text style={styles.nudgeTitle}>Back up your account</Text>
                <Text style={styles.nudgeText}>
                  Save your account number so you can use Splituation on a new phone.
                </Text>
                <View style={styles.nudgeActions}>
                  <Link href="/account" style={styles.nudgeLink}>
                    Back up now
                  </Link>
                  <Pressable onPress={() => setNudgeHidden(true)} accessibilityRole="button">
                    <Text style={styles.nudgeLater}>Later</Text>
                  </Pressable>
                </View>
              </View>
            )}
          </View>
        }
        ListEmptyComponent={<Text style={styles.empty}>No groups yet.</Text>}
        renderItem={({ item: { group, total } }) => (
          <Link href={{ pathname: '/group/[id]', params: { id: group.id } }} asChild>
            <Pressable style={styles.card}>
              <Text style={styles.name}>{group.name}</Text>
              <View style={styles.meta}>
                <Text style={styles.muted}>{group.members.map((m) => m.name).join(', ')}</Text>
                <Text style={styles.muted}>{formatMoney(total, group.currency)}</Text>
              </View>
            </Pressable>
          </Link>
        )}
      />
    </>
  );
}

const styles = StyleSheet.create({
  container: { padding: 16, gap: 12 },
  card: { backgroundColor: colors.card, borderRadius: 12, padding: 16, gap: 4 },
  name: { fontSize: 18, fontWeight: '600', color: colors.text },
  meta: { flexDirection: 'row', justifyContent: 'space-between', gap: 12 },
  muted: { color: colors.muted, flexShrink: 1 },
  hello: { fontSize: 24, fontWeight: '700', color: colors.text, marginBottom: 4 },
  nudge: { backgroundColor: '#eef2ff', borderRadius: 12, padding: 16, gap: 6 },
  nudgeTitle: { fontSize: 16, fontWeight: '700', color: colors.text },
  nudgeText: { color: colors.text, lineHeight: 20 },
  nudgeActions: { flexDirection: 'row', gap: 20, marginTop: 6, alignItems: 'center' },
  nudgeLink: { color: colors.primary, fontWeight: '700', fontSize: 15 },
  nudgeLater: { color: colors.muted, fontSize: 15 },
  headerLink: { color: colors.primary, fontSize: 16, fontWeight: '600' },
  empty: { textAlign: 'center', color: colors.muted, marginTop: 48 },
});
