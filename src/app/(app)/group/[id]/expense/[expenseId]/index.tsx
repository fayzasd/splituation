import { router, Stack, useLocalSearchParams } from 'expo-router';
import { type ReactNode, useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { iconFor, tabular } from '@/components/theme';
import { Avatar, Button, Card, IconTile, Pill, theme, type } from '@/components/ui';
import { inGroupCurrency } from '@/lib/fx';
import { formatMoney, toDecimalString } from '@/lib/money';
import { expenseShares } from '@/lib/split';
import { myMemberId, useAppStore, useSession } from '@/store';

/** One expense: who paid, how it was split, what it means for you, and its history. */
export default function ExpenseDetail() {
  const { id, expenseId } = useLocalSearchParams<{ id: string; expenseId: string }>();
  const group = useAppStore((s) => s.groups[id]);
  const expense = useAppStore((s) => s.expenses[expenseId]);
  const activityMap = useAppStore((s) => s.activity);
  const deleteExpense = useAppStore((s) => s.deleteExpense);
  const personId = useSession((s) => s.me?.id);
  const myId = useAppStore((s) => myMemberId(s, id, personId));
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const history = useMemo(
    () =>
      Object.values(activityMap)
        .filter((a) => a.groupId === id && (a.expenseId === expenseId || a.otherExpenseId === expenseId))
        .sort((a, b) => a.at.localeCompare(b.at)),
    [activityMap, id, expenseId],
  );

  if (!group || !expense) {
    return (
      <View style={styles.gone}>
        <Text style={[type.bodySm, { color: theme.sub }]}>This expense was deleted.</Text>
      </View>
    );
  }

  const cur = group.currency;
  const converted = inGroupCurrency(expense, cur);
  const shares = expenseShares(converted);
  const name = (m: string) => (m === myId ? 'You' : (group.members.find((x) => x.id === m)?.name ?? 'Someone'));
  const realName = (m: string) => group.members.find((x) => x.id === m)?.name ?? '?';
  const myNet = myId ? (converted.payers[myId] ?? 0) - (shares[myId] ?? 0) : 0;
  const involved = !!myId && ((converted.payers[myId] ?? 0) > 0 || (shares[myId] ?? 0) > 0);
  const canDelete = myId === expense.createdBy;
  const when = new Date(expense.date).toLocaleDateString('en-GB', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });

  const remove = () => {
    if (!confirming) return setConfirming(true);
    try {
      deleteExpense(expense.id, myId!);
      router.back();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not delete this expense.');
    }
  };

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <Stack.Screen options={{ title: '' }} />

      <View style={styles.hero}>
        <IconTile icon={iconFor(expense.description)} size={64} tinted />
        <Text style={[type.headlineMd, { color: theme.ink, textAlign: 'center' }]}>{expense.description}</Text>
        <Text style={[type.displayLgMobile, tabular, { color: theme.ink }]}>{formatMoney(converted.amount, cur)}</Text>
        <Text style={[type.bodySm, { color: theme.sub }]}>
          {when} · added by {name(expense.createdBy)}
        </Text>
        <View style={styles.badges}>
          {expense.kind === 'loan' && <Pill tone="accent" label="loan" />}
          {expense.fullSplit && <Pill tone="accent" label="whole group" />}
          {expense.recurringId && <Pill tone="grey" label="repeats monthly" />}
        </View>
        {expense.currency && expense.currency !== cur && (
          <Text style={[type.bodySm, { color: theme.sub, textAlign: 'center' }]}>
            Paid {expense.currency} {toDecimalString(expense.amount, expense.currency)}, converted at {expense.fxRate}{' '}
            (the rate on the day)
          </Text>
        )}
      </View>

      {involved && (
        <View
          style={[
            styles.mine,
            { backgroundColor: myNet > 0 ? theme.greenSoft : myNet < 0 ? theme.redSoft : theme.surface },
          ]}
        >
          <Text style={[type.labelMd, { color: theme.sub }]}>
            {myNet > 0 ? 'You lent' : myNet < 0 ? 'You owe' : 'You'}
          </Text>
          <Text style={[type.headlineMd, tabular, { color: theme.ink }]}>
            {myNet === 0 ? 'Even on this one' : formatMoney(Math.abs(myNet), cur)}
          </Text>
        </View>
      )}

      <Block title="Paid by">
        {Object.entries(converted.payers).map(([m, v]) => (
          <PersonRow key={m} name={realName(m)} label={name(m)} value={formatMoney(v, cur)} />
        ))}
      </Block>

      <Block title="Split">
        {Object.entries(shares)
          .filter(([, v]) => v > 0)
          .map(([m, v]) => (
            <PersonRow key={m} name={realName(m)} label={name(m)} value={formatMoney(v, cur)} />
          ))}
        {converted.charges && (
          <Text style={[type.bodySm, styles.note]}>
            Includes {formatMoney(converted.charges.amount, cur)}{' '}
            {(converted.charges.label ?? 'tax, service & tip').toLowerCase()}, split{' '}
            {converted.charges.mode === 'equal' ? 'equally' : 'by what each had'}.
          </Text>
        )}
      </Block>

      {history.length > 0 && (
        <Block title="History">
          {history.map((a) => (
            <View key={a.id} style={styles.historyRow}>
              <Text style={[type.bodySm, { color: theme.ink }]}>
                {a.kind === 'expense_added'
                  ? `${a.actor ? name(a.actor) : 'Someone'} added it`
                  : a.kind === 'expense_edited'
                    ? `${a.actor ? name(a.actor) : 'Someone'} changed ${(a.changes ?? []).map((c) => c.field).join(', ')}`
                    : a.kind === 'possible_duplicate'
                      ? 'Might be a duplicate of another expense'
                      : a.kind === 'duplicate_merged'
                        ? 'Logged twice, so the copies were merged'
                        : a.kind.replace('_', ' ')}
              </Text>
              {a.flagged && <Pill tone="amber" label="changed after payments were made" />}
              <Text style={[type.labelSm, { color: theme.faint }]}>
                {new Date(a.at).toLocaleString('en-GB', {
                  day: 'numeric',
                  month: 'short',
                  hour: '2-digit',
                  minute: '2-digit',
                })}
              </Text>
            </View>
          ))}
        </Block>
      )}

      {canDelete ? (
        <View style={{ gap: theme.space.md }}>
          <Button
            label="Edit expense"
            variant="dark"
            onPress={() =>
              router.push({
                pathname: '/group/[id]/expense/[expenseId]/edit',
                params: { id: group.id, expenseId: expense.id },
              })
            }
          />
          <Pressable
            onPress={remove}
            accessibilityRole="button"
            style={({ pressed }) => [styles.delete, confirming && styles.deleteConfirm, pressed && { opacity: 0.8 }]}
          >
            <Text style={[type.labelLg, { color: confirming ? '#fff' : theme.red }]}>
              {confirming ? 'Tap again to delete' : 'Delete expense'}
            </Text>
          </Pressable>
        </View>
      ) : (
        <Text style={[type.bodySm, styles.note, { textAlign: 'center' }]}>
          Only {realName(expense.createdBy)} can change or delete this.
        </Text>
      )}
      {error && <Text style={[type.bodySm, { color: theme.red, textAlign: 'center' }]}>{error}</Text>}
    </ScrollView>
  );
}

function Block({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View style={{ gap: theme.space.sm }}>
      <Text style={[type.titleLg, { color: theme.ink }]}>{title}</Text>
      <Card style={{ gap: theme.space.md }}>{children}</Card>
    </View>
  );
}

function PersonRow({ name, label, value }: { name: string; label: string; value: string }) {
  return (
    <View style={styles.personRow}>
      <Avatar name={name} size={32} />
      <Text style={[type.bodySm, { flex: 1, color: theme.ink, fontSize: 16 }]}>{label}</Text>
      <Text style={[type.labelLg, tabular, { color: theme.ink }]}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { padding: theme.space.page, paddingBottom: 60, gap: theme.space.xl },
  gone: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  hero: { alignItems: 'center', gap: theme.space.sm },
  badges: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, justifyContent: 'center' },
  mine: { borderRadius: theme.radius.base, padding: theme.space.lg, gap: theme.space.xs },
  personRow: { flexDirection: 'row', alignItems: 'center', gap: theme.space.md },
  note: { color: theme.sub },
  historyRow: { gap: 4 },
  delete: {
    borderWidth: 1,
    borderColor: theme.red,
    borderRadius: theme.radius.base,
    paddingVertical: 14,
    alignItems: 'center',
  },
  deleteConfirm: { backgroundColor: theme.red },
});
