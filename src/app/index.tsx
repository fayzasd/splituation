import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { computeBalances, formatMoney, simplifyDebts } from '@/lib/balances';
import type { Expense } from '@/lib/types';

// Sample data until groups and expenses are stored and editable.
const NAMES: Record<string, string> = { fayiz: 'Fayiz', sara: 'Sara', omar: 'Omar' };

const EXPENSES: Expense[] = [
  {
    id: '1',
    description: 'Dinner',
    amount: 9000,
    paidBy: 'fayiz',
    split: { type: 'equal', members: ['fayiz', 'sara', 'omar'] },
  },
  {
    id: '2',
    description: 'Taxi to the airport',
    amount: 4500,
    paidBy: 'sara',
    split: { type: 'shares', shares: { fayiz: 1, sara: 1, omar: 2 } },
  },
];

export default function Index() {
  const balances = computeBalances(EXPENSES);
  const payments = simplifyDebts(balances);

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <Text style={styles.title}>Weekend trip</Text>
      <Text style={styles.note}>Sample data. Adding expenses is the next milestone.</Text>

      <Text style={styles.heading}>Expenses</Text>
      {EXPENSES.map((e) => (
        <View key={e.id} style={styles.row}>
          <Text style={styles.rowMain}>{e.description}</Text>
          <Text>
            {formatMoney(e.amount)} paid by {NAMES[e.paidBy]}
          </Text>
        </View>
      ))}

      <Text style={styles.heading}>Balances</Text>
      {Object.entries(balances).map(([id, cents]) => (
        <View key={id} style={styles.row}>
          <Text style={styles.rowMain}>{NAMES[id]}</Text>
          <Text style={cents < 0 ? styles.owes : styles.owed}>
            {cents < 0 ? `owes ${formatMoney(-cents)}` : `is owed ${formatMoney(cents)}`}
          </Text>
        </View>
      ))}

      <Text style={styles.heading}>Settle up</Text>
      {payments.map((p) => (
        <Text key={`${p.from}-${p.to}`} style={styles.payment}>
          {NAMES[p.from]} pays {NAMES[p.to]} {formatMoney(p.amount)}
        </Text>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 24, paddingTop: 64, gap: 8 },
  title: { fontSize: 28, fontWeight: '700' },
  note: { color: '#666', marginBottom: 8 },
  heading: { fontSize: 18, fontWeight: '600', marginTop: 16 },
  row: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 4 },
  rowMain: { fontWeight: '500' },
  owes: { color: '#c0392b' },
  owed: { color: '#1e8449' },
  payment: { fontSize: 16, paddingVertical: 2 },
});
