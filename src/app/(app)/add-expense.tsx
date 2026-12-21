import { router } from 'expo-router';
import { useMemo, useRef, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { type ExpenseDraft, ExpenseForm } from '@/components/ExpenseForm';
import { groupIcon } from '@/components/theme';
import { Button, Chip, Icon, theme, type } from '@/components/ui';
import { myGroups, useAppStore, useSession } from '@/store';

/** Add an expense from Home: pick the group at the top, then fill in the same form as inside a group. */
export default function AddExpensePage() {
  const groups = useAppStore((s) => s.groups);
  const expenses = useAppStore((s) => s.expenses);
  const settlements = useAppStore((s) => s.settlements);
  const meId = useSession((s) => s.me?.id);
  const mine = useMemo(() => myGroups({ groups, expenses, settlements }, meId), [groups, expenses, settlements, meId]);
  const [groupId, setGroupId] = useState(mine[0]?.group.id);
  // Keep what's been typed when switching group; the people-related choices start over.
  const draft = useRef<ExpenseDraft>({ description: '', amountText: '' });

  if (!groupId || !groups[groupId]) {
    return (
      <View style={styles.empty}>
        <Text style={[type.bodySm, { color: theme.sub, textAlign: 'center' }]}>
          Expenses live in a group. Make one first, then add the expense to it.
        </Text>
        <Button label="New group" onPress={() => router.replace('/new-group')} />
      </View>
    );
  }

  const picker = (
    <View style={styles.picker}>
      <Text style={[type.labelMd, { color: theme.sub }]}>Group</Text>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.chipScroll}
        contentContainerStyle={styles.chips}
        keyboardShouldPersistTaps="handled"
      >
        {mine.map(({ group }) => (
          <Chip
            key={group.id}
            label={group.name}
            selected={group.id === groupId}
            onPress={() => setGroupId(group.id)}
          />
        ))}
      </ScrollView>
      <View style={styles.selected}>
        <Icon name={groupIcon(groups[groupId].name)} size={16} color={theme.sub} />
        <Text style={[type.bodySm, { color: theme.sub }]}>
          {groups[groupId].members.filter((m) => !m.leftAt).length} people · {groups[groupId].currency}
        </Text>
      </View>
    </View>
  );

  return (
    <ExpenseForm
      key={groupId}
      groupId={groupId}
      header={picker}
      initial={draft.current}
      onDraftChange={(d) => (draft.current = d)}
    />
  );
}

const styles = StyleSheet.create({
  empty: { flex: 1, padding: theme.space.xl, gap: theme.space.lg, justifyContent: 'center' },
  picker: { gap: theme.space.sm, marginBottom: theme.space.xl },
  chipScroll: { marginHorizontal: -18, flexGrow: 0 },
  chips: { gap: theme.space.sm, paddingHorizontal: 18 },
  selected: { flexDirection: 'row', alignItems: 'center', gap: 6 },
});
