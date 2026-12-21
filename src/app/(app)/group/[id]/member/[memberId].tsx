import { Stack, useLocalSearchParams } from 'expo-router';
import { useMemo } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { emojiFor } from '@/components/theme';
import { Avatar, EmojiTile, Pill, Section, theme } from '@/components/ui';
import type { LedgerEntry } from '@/lib/ledger';
import { formatMoney, toDecimalString } from '@/lib/money';
import { groupLedger, myMemberId, useAppStore, useSession } from '@/store';

/** One person's log: every calculation in this group that touched them. */
export default function MemberLog() {
  const { id, memberId } = useLocalSearchParams<{ id: string; memberId: string }>();
  const groups = useAppStore((s) => s.groups);
  const expenses = useAppStore((s) => s.expenses);
  const settlements = useAppStore((s) => s.settlements);
  const personId = useSession((s) => s.me?.id);
  const group = groups[id];

  const ledger = useMemo(
    () => groupLedger({ groups, expenses, settlements }, id, memberId),
    [groups, expenses, settlements, id, memberId],
  );
  if (!group || !ledger) return null;

  const myId = myMemberId({ groups, expenses, settlements }, id, personId);
  const name = (m: string) => (m === myId ? 'you' : (group.members.find((x) => x.id === m)?.name ?? 'someone'));
  const who = group.members.find((m) => m.id === memberId)?.name ?? 'Someone';
  const money = (v: number) => formatMoney(v, group.currency);

  return (
    <View style={{ flex: 1, backgroundColor: theme.bg }}>
      <Stack.Screen options={{ title: memberId === myId ? 'Your log' : `${who}'s log` }} />
      <ScrollView contentContainerStyle={styles.container}>
        <View style={styles.head}>
          <Avatar name={who} size={56} />
          <View>
            <Text style={styles.headName}>{memberId === myId ? 'You' : who}</Text>
            <Text
              style={[
                styles.headBalance,
                { color: ledger.balance < 0 ? theme.red : ledger.balance > 0 ? theme.green : theme.sub },
              ]}
            >
              {ledger.balance < 0
                ? `owe ${money(-ledger.balance)}`
                : ledger.balance > 0
                  ? `get back ${money(ledger.balance)}`
                  : 'all settled'}
            </Text>
          </View>
        </View>

        {(ledger.suggested.length > 0 || ledger.direct.length > 0) && (
          <View style={styles.why}>
            <Text style={styles.whyTitle}>Who pays whom</Text>
            {ledger.suggested.map((p) => (
              <Text key={`s-${p.from}-${p.to}`} style={styles.whyLine}>
                ✅ {cap(name(p.from))} pay{p.from === myId ? '' : 's'} {name(p.to)}{' '}
                <Text style={styles.bold}>{money(p.amount)}</Text>
              </Text>
            ))}
            {ledger.simplified && (
              <>
                <Text style={styles.whyNote}>Simplified so fewer payments are needed. Before simplifying:</Text>
                {ledger.direct.map((p) => (
                  <Text key={`d-${p.from}-${p.to}`} style={styles.whyDirect}>
                    {cap(name(p.from))} owe{p.from === myId ? '' : 's'} {name(p.to)} {money(p.amount)}
                  </Text>
                ))}
              </>
            )}
          </View>
        )}

        <Section title="Every calculation">
          {ledger.entries.length === 0 && <Text style={styles.empty}>Nothing yet.</Text>}
          {ledger.entries.map((e) => (
            <Entry key={e.id} e={e} money={money} name={name} groupCurrency={group.currency} />
          ))}
        </Section>
      </ScrollView>
    </View>
  );
}

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

function Entry({
  e,
  money,
  name,
  groupCurrency,
}: {
  e: LedgerEntry;
  money: (v: number) => string;
  name: (id: string) => string;
  groupCurrency: string;
}) {
  const date = new Date(e.date).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
  if (e.kind === 'payment') {
    return (
      <View style={styles.row}>
        <EmojiTile emoji="💸" size={44} tint={theme.greenSoft} />
        <View style={{ flex: 1 }}>
          <Text style={styles.rowTitle}>
            {e.direction === 'paid' ? `Paid ${name(e.other)}` : `Received from ${name(e.other)}`}
          </Text>
          <Text style={styles.rowSub}>
            {date}
            {e.nettedId ? ' · combined across groups' : ''}
          </Text>
        </View>
        <Amounts change={e.change} balance={e.balance} money={money} />
      </View>
    );
  }
  const details = [
    `paid ${money(e.paid)}`,
    `share ${money(e.share)}`,
    e.splitType === 'equal' ? `split equally by ${e.peopleInSplit}` : `split by ${e.splitType}`,
  ];
  return (
    <View style={styles.row}>
      <EmojiTile emoji={emojiFor(e.description)} size={44} />
      <View style={{ flex: 1, gap: 3 }}>
        <Text style={styles.rowTitle}>{e.description}</Text>
        <Text style={styles.rowSub}>
          {date} · {details.join(' · ')}
        </Text>
        <View style={styles.badges}>
          {e.payerCount > 1 && <Pill label={`${e.payerCount} payers`} />}
          {e.chargesShare ? <Pill label={`incl. ${money(e.chargesShare)} tax/tip (${e.chargesMode})`} /> : null}
          {e.roundingAbsorbed ? (
            <Pill tone="accent" label={`+${toDecimalString(e.roundingAbsorbed, groupCurrency)} rounding (payer)`} />
          ) : null}
          {e.fx && <Pill label={`${e.fx.currency} ${toDecimalString(e.fx.amount, e.fx.currency)} × ${e.fx.rate}`} />}
          {e.fullSplit && <Pill tone="accent" label="whole group" />}
          {e.loan && <Pill tone="accent" label="loan" />}
        </View>
      </View>
      <Amounts change={e.change} balance={e.balance} money={money} />
    </View>
  );
}

function Amounts({ change, balance, money }: { change: number; balance: number; money: (v: number) => string }) {
  return (
    <View style={{ alignItems: 'flex-end' }}>
      <Text style={[styles.change, { color: change >= 0 ? theme.green : theme.red }]}>
        {change >= 0 ? '+' : '−'}
        {money(Math.abs(change))}
      </Text>
      <Text style={styles.balance}>= {money(balance)}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { padding: 18, paddingBottom: 60, gap: 16 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  headName: { fontSize: 22, fontWeight: '900', color: theme.ink },
  headBalance: { fontSize: 16, fontWeight: '800' },
  why: { backgroundColor: theme.surface, borderRadius: 18, padding: 16, gap: 6 },
  whyTitle: { fontWeight: '900', color: theme.ink, fontSize: 15 },
  whyLine: { color: theme.ink, fontSize: 15 },
  whyNote: { color: theme.sub, fontSize: 13, marginTop: 6 },
  whyDirect: { color: theme.sub, fontSize: 13 },
  bold: { fontWeight: '800' },
  row: {
    flexDirection: 'row',
    gap: 12,
    alignItems: 'center',
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: theme.line,
  },
  rowTitle: { fontWeight: '800', color: theme.ink, fontSize: 15 },
  rowSub: { color: theme.sub, fontSize: 12 },
  badges: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  change: { fontWeight: '900', fontSize: 15 },
  balance: { color: theme.faint, fontSize: 12, fontWeight: '600' },
  empty: { color: theme.sub },
});
