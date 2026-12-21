import { useLocalSearchParams } from 'expo-router';
import { Text } from 'react-native';

import { ExpenseForm } from '@/components/ExpenseForm';
import { theme } from '@/components/ui';
import { useAppStore } from '@/store';

/** Change an expense. Only the person who added it gets here (the expense page hides the button). */
export default function EditExpense() {
  const { id, expenseId } = useLocalSearchParams<{ id: string; expenseId: string }>();
  const expense = useAppStore((s) => s.expenses[expenseId]);
  if (!expense) return <Text style={{ padding: 20, color: theme.sub }}>This expense was deleted.</Text>;
  return <ExpenseForm groupId={id} editing={expense} />;
}
