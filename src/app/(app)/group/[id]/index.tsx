import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useMemo } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { Button, colors, Section } from '@/components/ui';
import { formatMoney } from '@/lib/money';
import { splitMembers } from '@/lib/split';
import { groupBalances, groupExpenses, groupSettleUp, useAppStore } from '@/store';

export default function GroupScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const groups = useAppStore((s) => s.groups);
  const expenses = useAppStore((s) => s.expenses);
  const settlements = useAppStore((s) => s.settlements);
  const group = groups[id];

  const view = useMemo(() => {
    const data = { groups, expenses, settlements };
    return {
      expenses: groupExpenses(data, id),
      balances: groupBalances(data, id),
      payments: groupSettleUp(data, id),
    };
  }, [groups, expenses, settlements, id]);

  if (!group) {
    return <Text style={styles.empty}>This group no longer exists.</Text>;
  }

  const name = (memberId: string) => group.members.find((m) => m.id === memberId)?.name ?? 'Someone';
  const money = (cents: number) => formatMoney(cents, group.currency);

  return (
    <>
      <Stack.Screen options={{ title: group.name }} />
      <ScrollView contentContainerStyle={styles.container}>
        <Button
          label="Add expense"
          onPress={() => router.push({ pathname: '/group/[id]/add-expense', params: { id } })}
        />

        <Section title="Balances">
          {group.members.map((m) => {
            const cents = view.balances[m.id] ?? 0;
            return (
              <View key={m.id} style={styles.row}>
                <Text style={styles.rowMain}>{m.name}</Text>
                <Text style={cents < 0 ? styles.owes : cents > 0 ? styles.owed : styles.muted}>
                  {cents < 0 ? `owes ${money(-cents)}` : cents > 0 ? `gets back ${money(cents)}` : 'settled up'}
                </Text>
              </View>
            );
          })}
        </Section>

        {view.payments.length > 0 && (
          <Section title="Settle up">
            {view.payments.map((p) => (
              <Text key={`${p.from}-${p.to}`} style={styles.payment}>
                {name(p.from)} pays {name(p.to)} {money(p.amount)}
              </Text>
            ))}
          </Section>
        )}

        <Section title="Expenses">
          {view.expenses.length === 0 && <Text style={styles.muted}>No expenses yet.</Text>}
          {view.expenses.map((e) => {
            const shareCount = splitMembers(e.split).length;
            const payers = Object.keys(e.payers).map(name).join(' & ');
            return (
              <View key={e.id} style={styles.card}>
                <View style={styles.row}>
                  <Text style={styles.rowMain}>{e.description}</Text>
                  <Text style={styles.rowMain}>{formatMoney(e.amount, e.currency ?? group.currency)}</Text>
                </View>
                <Text style={styles.muted}>
                  {payers} paid · split {e.split.type === 'equal' ? 'equally' : `by ${e.split.type}`} between{' '}
                  {shareCount} · {new Date(e.date).toLocaleDateString()}
                </Text>
              </View>
            );
          })}
        </Section>
      </ScrollView>
    </>
  );
}

const styles = StyleSheet.create({
  container: { padding: 16, paddingBottom: 48 },
  row: { flexDirection: 'row', justifyContent: 'space-between', gap: 12 },
  rowMain: { fontWeight: '500', color: colors.text, flexShrink: 1 },
  card: { backgroundColor: colors.card, borderRadius: 10, padding: 12, gap: 4 },
  muted: { color: colors.muted },
  owes: { color: colors.owes },
  owed: { color: colors.owed },
  payment: { fontSize: 16, color: colors.text },
  empty: { textAlign: 'center', color: colors.muted, marginTop: 48 },
});
