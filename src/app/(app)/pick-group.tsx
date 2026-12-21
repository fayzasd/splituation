import { router } from 'expo-router';
import { useMemo } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { groupIcon } from '@/components/theme';
import { Icon, IconTile, theme, type } from '@/components/ui';
import { myGroups, useAppStore, useSession } from '@/store';

/** Opened from Home's "Add expense" when you're in more than one group: pick where the expense goes. */
export default function PickGroup() {
  const groups = useAppStore((s) => s.groups);
  const expenses = useAppStore((s) => s.expenses);
  const settlements = useAppStore((s) => s.settlements);
  const meId = useSession((s) => s.me?.id);
  const mine = useMemo(() => myGroups({ groups, expenses, settlements }, meId), [groups, expenses, settlements, meId]);

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <Text style={[type.bodySm, { color: theme.sub }]}>Which group is this expense for?</Text>
      {mine.map(({ group }) => (
        <Pressable
          key={group.id}
          accessibilityRole="button"
          onPress={() => router.replace({ pathname: '/group/[id]/add-expense', params: { id: group.id } })}
          style={({ pressed }) => [styles.row, pressed && { backgroundColor: theme.surface }]}
        >
          <IconTile icon={groupIcon(group.name)} size={44} />
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text style={[type.titleMd, { color: theme.ink }]} numberOfLines={1}>
              {group.name}
            </Text>
            <Text style={[type.bodySm, { color: theme.sub }]}>{group.members.length} people</Text>
          </View>
          <Icon name="chevron-right" size={22} color={theme.sub} />
        </Pressable>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: theme.space.page, gap: theme.space.sm },
  row: {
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
