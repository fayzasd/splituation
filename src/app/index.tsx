import { Link } from 'expo-router';
import { useMemo } from 'react';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';

import { colors } from '@/components/ui';
import { formatMoney } from '@/lib/balances';
import { groupTotal, useAppStore } from '@/store';

export default function GroupsScreen() {
  const groups = useAppStore((s) => s.groups);
  const expenses = useAppStore((s) => s.expenses);
  const settlements = useAppStore((s) => s.settlements);

  const rows = useMemo(
    () =>
      Object.values(groups)
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
        .map((g) => ({ group: g, total: groupTotal({ groups, expenses, settlements }, g.id) })),
    [groups, expenses, settlements],
  );

  return (
    <FlatList
      contentContainerStyle={styles.container}
      data={rows}
      keyExtractor={(r) => r.group.id}
      ListEmptyComponent={<Text style={styles.empty}>No groups yet. Nothing is stored in the app until you add it.</Text>}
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
  );
}

const styles = StyleSheet.create({
  container: { padding: 16, gap: 12 },
  card: { backgroundColor: colors.card, borderRadius: 12, padding: 16, gap: 4 },
  name: { fontSize: 18, fontWeight: '600', color: colors.text },
  meta: { flexDirection: 'row', justifyContent: 'space-between', gap: 12 },
  muted: { color: colors.muted, flexShrink: 1 },
  empty: { textAlign: 'center', color: colors.muted, marginTop: 48 },
});
