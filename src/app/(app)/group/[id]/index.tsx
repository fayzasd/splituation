import { router, Stack, useLocalSearchParams } from 'expo-router';
import { type ComponentProps, useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { groupIcon, iconFor } from '@/components/theme';
import { Avatar, AvatarStack, Button, Icon, IconTile, Pill, StickyBar, Tabs, theme } from '@/components/ui';
import { inGroupCurrency } from '@/lib/fx';
import { appUrl } from '@/services/apiBase';
import { shareText } from '@/services/shareText';
import { formatMoney, toDecimalString } from '@/lib/money';
import { expenseShares } from '@/lib/split';
import type { GroupExpense } from '@/lib/types';
import {
  api,
  groupActivity,
  groupBalances,
  groupExpenses,
  groupSettleUp,
  groupTotal,
  myMemberId,
  sync,
  useAppStore,
  useSession,
  type Activity,
} from '@/store';

type Tab = 'expenses' | 'balances' | 'activity';

const dayLabel = (iso: string) =>
  new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });

export default function GroupScreen() {
  const params = useLocalSearchParams<{ id: string; tab?: Tab }>();
  const id = params.id;
  const [tab, setTab] = useState<Tab>(params.tab ?? 'expenses');
  const groups = useAppStore((s) => s.groups);
  const expenses = useAppStore((s) => s.expenses);
  const settlements = useAppStore((s) => s.settlements);
  const activity = useAppStore((s) => s.activity);
  const personId = useSession((s) => s.me?.id);
  const group = groups[id];

  const view = useMemo(() => {
    const data = { groups, expenses, settlements, activity, recurring: {} };
    return {
      expenses: groupExpenses(data, id),
      balances: groupBalances(data, id),
      payments: groupSettleUp(data, id),
      total: groupTotal(data, id),
      activity: groupActivity(data, id),
      myId: myMemberId(data, id, personId),
    };
  }, [groups, expenses, settlements, activity, id, personId]);

  if (!group) return <Text style={styles.emptyText}>This group no longer exists.</Text>;

  const name = (memberId: string) =>
    memberId === view.myId ? 'You' : (group.members.find((m) => m.id === memberId)?.name ?? 'Someone');
  const money = (minor: number) => formatMoney(minor, group.currency);
  const myBalance = view.myId ? (view.balances[view.myId] ?? 0) : 0;

  // Expenses grouped by day, like an order history.
  const byDay: { day: string; items: GroupExpense[] }[] = [];
  for (const e of view.expenses) {
    const d = dayLabel(e.date);
    const last = byDay[byDay.length - 1];
    if (last?.day === d) last.items.push(e);
    else byDay.push({ day: d, items: [e] });
  }

  return (
    <View style={{ flex: 1, backgroundColor: theme.bg }}>
      <Stack.Screen options={{ title: '' }} />
      <ScrollView contentContainerStyle={styles.container}>
        {/* Header */}
        <View style={styles.header}>
          <IconTile icon={groupIcon(group.name)} size={72} tinted />
          <View style={{ flex: 1, gap: 4 }}>
            <Text style={styles.title}>{group.name}</Text>
            <Text style={styles.sub}>
              {money(view.total)} spent · {group.members.length} people
            </Text>
            <AvatarStack names={group.members.map((m) => m.name)} max={6} />
          </View>
        </View>
        {!group.demo && <GroupLinkButton groupId={group.id} name={group.name} />}

        <View style={[styles.myCard, myBalance < 0 ? styles.myOwe : myBalance > 0 ? styles.myOwed : null]}>
          <Text style={styles.myLabel}>{myBalance < 0 ? 'You owe' : myBalance > 0 ? 'You get back' : 'You are'}</Text>
          <Text style={styles.myValue}>{myBalance === 0 ? 'all settled ✓' : money(Math.abs(myBalance))}</Text>
          {view.myId && (
            <Pressable
              onPress={() =>
                router.push({ pathname: '/group/[id]/member/[memberId]', params: { id, memberId: view.myId! } })
              }
            >
              <Text style={styles.myLink}>See how this adds up ›</Text>
            </Pressable>
          )}
        </View>

        <Tabs
          tabs={[
            { key: 'expenses', label: `Expenses (${view.expenses.length})` },
            { key: 'balances', label: 'Balances' },
            { key: 'activity', label: 'Activity' },
          ]}
          value={tab}
          onChange={setTab}
        />

        {tab === 'expenses' &&
          (view.expenses.length === 0 ? (
            <View style={styles.empty}>
              <IconTile icon="receipt-long" size={64} tinted />
              <Text style={styles.emptyText}>No expenses yet. Add the first one below.</Text>
            </View>
          ) : (
            byDay.map(({ day, items }) => (
              <View key={day} style={{ gap: 4 }}>
                <Text style={styles.day}>{day}</Text>
                {items.map((e) => (
                  <ExpenseRow key={e.id} expense={e} currency={group.currency} myId={view.myId} name={name} />
                ))}
              </View>
            ))
          ))}

        {tab === 'balances' && (
          <View style={{ gap: 14 }}>
            {view.payments.length > 0 && (
              <View style={styles.settleBox}>
                <Text style={styles.settleTitle}>
                  Settle up in {view.payments.length} payment{view.payments.length > 1 ? 's' : ''}
                </Text>
                {view.payments.map((p) => (
                  <View key={`${p.from}-${p.to}`} style={styles.payment}>
                    <Avatar name={group.members.find((m) => m.id === p.from)?.name ?? '?'} size={30} />
                    <Text style={styles.paymentText}>
                      <Text style={styles.bold}>{name(p.from)}</Text> pay{p.from === view.myId ? '' : 's'}{' '}
                      <Text style={styles.bold}>{p.to === view.myId ? 'you' : name(p.to)}</Text>
                    </Text>
                    <Pressable
                      onPress={() =>
                        router.push({
                          pathname: '/group/[id]/settle',
                          params: { id, from: p.from, to: p.to, amount: String(p.amount) },
                        })
                      }
                      style={styles.recordButton}
                    >
                      <Text style={styles.recordText}>{money(p.amount)} ›</Text>
                    </Pressable>
                  </View>
                ))}
              </View>
            )}
            {group.members.map((m) => {
              const b = view.balances[m.id] ?? 0;
              return (
                <Pressable
                  key={m.id}
                  style={styles.memberRow}
                  onPress={() =>
                    router.push({ pathname: '/group/[id]/member/[memberId]', params: { id, memberId: m.id } })
                  }
                >
                  <Avatar name={m.name} />
                  <View style={{ flex: 1 }}>
                    <Text style={styles.memberName}>
                      {m.name}
                      {m.id === view.myId ? ' (you)' : ''}
                    </Text>
                    <Text style={styles.memberSub}>
                      {m.leftAt ? 'Left the group' : m.personId ? 'On Splituation' : 'Not on the app yet'}
                    </Text>
                  </View>
                  {b > 0 ? (
                    <Pill tone="green" label={`gets ${money(b)}`} />
                  ) : b < 0 ? (
                    <Pill tone="red" label={`owes ${money(-b)}`} />
                  ) : (
                    <Pill label="settled" />
                  )}
                  <Text style={styles.chev}>›</Text>
                </Pressable>
              );
            })}
          </View>
        )}

        {tab === 'activity' && (
          <View style={{ gap: 2 }}>
            {view.activity.map((a) => (
              <ActivityRow key={a.id} a={a} name={name} money={money} expenses={expenses} />
            ))}
          </View>
        )}
      </ScrollView>

      <StickyBar
        title={myBalance < 0 ? `You owe ${money(-myBalance)}` : `${view.expenses.length} expenses`}
        subtitle={myBalance < 0 ? 'Tap Balances to settle up' : `${group.members.length} people`}
        action="＋ Add expense"
        onPress={() => router.push({ pathname: '/group/[id]/add-expense', params: { id } })}
      />
    </View>
  );
}

/** Send friends a link that adds them to this group. */
function GroupLinkButton({ groupId, name }: { groupId: string; name: string }) {
  const [note, setNote] = useState<string | null>(null);
  const send = async () => {
    setNote(null);
    try {
      await sync.sync(); // a brand-new group needs to reach the server before it has a link
      const { joinToken } = await api.get<{ joinToken: string }>(`groups/link?groupId=${encodeURIComponent(groupId)}`);
      const link = `${appUrl()}/g/${groupId}?t=${joinToken}`;
      const result = await shareText(`Join "${name}" on Splituation so we can split costs: ${link}`);
      if (result === 'copied') setNote('Link copied. Paste it in your group chat.');
    } catch {
      setNote("Couldn't make a link. Check your connection and try again.");
    }
  };
  return (
    <View style={{ gap: 6 }}>
      <Button label="Invite friends to this group" variant="soft" onPress={send} />
      {note && <Text style={styles.sub}>{note}</Text>}
    </View>
  );
}

function ExpenseRow({
  expense: e,
  currency,
  myId,
  name,
}: {
  expense: GroupExpense;
  currency: string;
  myId?: string;
  name: (id: string) => string;
}) {
  const converted = inGroupCurrency(e, currency);
  const shares = expenseShares(converted);
  const myPaid = myId ? (converted.payers[myId] ?? 0) : 0;
  const myShare = myId ? (shares[myId] ?? 0) : 0;
  const net = myPaid - myShare;
  const payers = Object.keys(e.payers).map(name);

  return (
    <Pressable
      onPress={() =>
        router.push({ pathname: '/group/[id]/expense/[expenseId]', params: { id: e.groupId, expenseId: e.id } })
      }
      accessibilityRole="button"
      style={({ pressed }) => [styles.expense, pressed && { opacity: 0.7 }]}
    >
      <IconTile icon={iconFor(e.description)} size={52} />
      <View style={{ flex: 1, gap: 3 }}>
        <Text style={styles.expenseTitle} numberOfLines={1}>
          {e.description}
        </Text>
        <Text style={styles.expenseSub} numberOfLines={1}>
          {payers.join(' & ')} paid {formatMoney(converted.amount, currency)}
        </Text>
        <View style={styles.badges}>
          {e.kind === 'loan' && <Pill tone="accent" label="loan" />}
          {e.fullSplit && <Pill tone="accent" label="whole group" />}
          {e.recurringId && <Pill tone="grey" label="🔁 monthly" />}
          {e.charges && <Pill tone="grey" label={`+ ${e.charges.label ?? 'tax/tip'}`} />}
          {e.currency && (
            <Pill tone="grey" label={`${e.currency} ${toDecimalString(e.amount, e.currency)} @ ${e.fxRate}`} />
          )}
        </View>
      </View>
      <View style={{ alignItems: 'flex-end' }}>
        {net > 0 ? (
          <>
            <Text style={styles.netLabel}>you lent</Text>
            <Text style={[styles.netValue, { color: theme.green }]}>{formatMoney(net, currency)}</Text>
          </>
        ) : net < 0 ? (
          <>
            <Text style={styles.netLabel}>you owe</Text>
            <Text style={[styles.netValue, { color: theme.red }]}>{formatMoney(-net, currency)}</Text>
          </>
        ) : (
          <Text style={styles.netLabel}>{myPaid || myShare ? 'even' : 'not involved'}</Text>
        )}
      </View>
    </Pressable>
  );
}

function ActivityRow({
  a,
  name,
  money,
  expenses,
}: {
  a: Activity;
  name: (id: string) => string;
  money: (m: number) => string;
  expenses: Record<string, GroupExpense>;
}) {
  const who = a.actor ? name(a.actor) : 'Someone';
  const what = (id?: string) => (id && expenses[id] ? `“${expenses[id].description}”` : 'an expense');
  const text: Record<Activity['kind'], string> = {
    expense_added: `${who} added ${what(a.expenseId)}`,
    expense_edited: a.memberId
      ? `${name(a.memberId)} was added to ${what(a.expenseId)} (whole-group expense)`
      : `${who} edited ${what(a.expenseId)}: ${(a.changes ?? []).map((c) => c.field).join(', ')}`,
    expense_deleted: `${who} deleted an expense`,
    payment_added: `${who} recorded a payment`,
    netted_payment: `Payment combined across ${(a.groups ?? []).map((g) => g.groupName).join(' and ')}`,
    member_added: `${a.memberId ? name(a.memberId) : 'Someone'} joined`,
    member_claimed: `${a.memberId ? name(a.memberId) : 'Someone'} joined Splituation and claimed their spot`,
    member_left: `${a.memberId ? name(a.memberId) : 'Someone'} left the group`,
    possible_duplicate: `${what(a.expenseId)} might be the same as ${what(a.otherExpenseId)}`,
    duplicate_merged: `${who} logged ${what(a.expenseId)} again, so they were merged`,
  };
  const icon: Record<Activity['kind'], ComponentProps<typeof Icon>['name']> = {
    expense_added: 'receipt-long',
    expense_edited: 'edit',
    expense_deleted: 'delete',
    payment_added: 'payments',
    netted_payment: 'bolt',
    member_added: 'waving-hand',
    member_claimed: 'celebration',
    member_left: 'logout',
    possible_duplicate: 'content-copy',
    duplicate_merged: 'link',
  };
  const impact = Object.entries(a.impact ?? {});

  return (
    <View style={styles.activity}>
      <View style={styles.activityIcon}>
        <Icon name={icon[a.kind]} size={20} color={theme.ink} />
      </View>
      <View style={{ flex: 1, gap: 4 }}>
        <Text style={styles.activityText}>{text[a.kind]}</Text>
        {a.flagged && <Pill tone="amber" label="⚠ Changed after payments were made" />}
        {a.warning && !a.warning.ok && <Pill tone="amber" label={`⚠ Paid ${money(a.warning.excess)} more than owed`} />}
        {impact.length > 0 && a.kind !== 'expense_added' && (
          <Text style={styles.activitySub}>
            {impact.map(([id, v]) => `${name(id)} ${money(v.before)} → ${money(v.after)}`).join(' · ')}
          </Text>
        )}
        <Text style={styles.activityTime}>
          {new Date(a.at).toLocaleString('en-GB', {
            day: 'numeric',
            month: 'short',
            hour: '2-digit',
            minute: '2-digit',
          })}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { padding: 18, paddingBottom: 140, gap: 16 },
  header: { flexDirection: 'row', gap: 16, alignItems: 'center' },
  title: { fontSize: 26, fontWeight: '900', color: theme.ink, letterSpacing: -0.5 },
  sub: { color: theme.sub, fontWeight: '600' },
  myCard: { backgroundColor: theme.surface, borderRadius: 18, padding: 16, gap: 2 },
  myOwe: { backgroundColor: theme.redSoft },
  myOwed: { backgroundColor: theme.greenSoft },
  myLabel: { color: theme.sub, fontWeight: '700' },
  myValue: { fontSize: 26, fontWeight: '900', color: theme.ink },
  myLink: { color: theme.accentDark, fontWeight: '800', marginTop: 6 },
  day: {
    color: theme.sub,
    fontWeight: '800',
    fontSize: 12,
    textTransform: 'uppercase',
    letterSpacing: 1,
    marginTop: 6,
  },
  expense: {
    flexDirection: 'row',
    gap: 12,
    alignItems: 'center',
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: theme.line,
  },
  expenseTitle: { fontSize: 16, fontWeight: '800', color: theme.ink },
  expenseSub: { color: theme.sub, fontSize: 13 },
  badges: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  netLabel: { color: theme.faint, fontSize: 12, fontWeight: '700' },
  netValue: { fontSize: 15, fontWeight: '900' },
  settleBox: { backgroundColor: theme.accentSoft, borderRadius: 18, padding: 16, gap: 12 },
  settleTitle: { fontWeight: '900', fontSize: 16, color: theme.ink },
  payment: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  paymentText: { flex: 1, color: theme.ink, fontSize: 15 },
  bold: { fontWeight: '800' },
  recordButton: { backgroundColor: theme.accent, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 8 },
  recordText: { color: '#fff', fontWeight: '800' },
  memberRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 6 },
  memberName: { fontSize: 16, fontWeight: '700', color: theme.ink },
  memberSub: { color: theme.faint, fontSize: 12 },
  chev: { fontSize: 22, color: theme.faint },
  activity: { flexDirection: 'row', gap: 12, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: theme.line },
  activityIcon: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: theme.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  activityText: { color: theme.ink, fontSize: 15, fontWeight: '600' },
  activitySub: { color: theme.sub, fontSize: 12 },
  activityTime: { color: theme.faint, fontSize: 12 },
  empty: { alignItems: 'center', gap: 8, paddingVertical: 32 },
  emptyText: { color: theme.sub, textAlign: 'center' },
});
