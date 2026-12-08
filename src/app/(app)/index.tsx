import { Link, Stack } from 'expo-router';
import { useMemo } from 'react';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';

import { colors } from '@/components/ui';
import { formatMoney } from '@/lib/balances';
import { groupTotal, useAppStore, useSession } from '@/store';

export default function GroupsScreen() {
  const groups = useAppStore((s) => s.groups);
  const expenses = useAppStore((s) => s.expenses);
  const settlements = useAppStore((s) => s.settlements);
  const me = useSession((s) => s.me);
  const invitesLeft = me?.invites.filter((i) => !i.sharedAt).length ?? 0;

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
        ListHeaderComponent={me ? <Text style={styles.hello}>Hi {me.name}</Text> : undefined}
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
  headerLink: { color: colors.primary, fontSize: 16, fontWeight: '600' },
  empty: { textAlign: 'center', color: colors.muted, marginTop: 48 },
});
