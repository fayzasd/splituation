import { useLocalSearchParams } from 'expo-router';

import { ExpenseForm } from '@/components/ExpenseForm';

/** Add an expense from inside a group. */
export default function AddExpenseToGroup() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <ExpenseForm groupId={id} />;
}
