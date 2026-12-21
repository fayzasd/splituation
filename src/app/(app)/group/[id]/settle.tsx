import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';

import { Avatar, Pill, StickyBar, theme } from '@/components/ui';
import { formatMoney, parseMoney, toDecimalString } from '@/lib/money';
import { checkPayment } from '@/lib/settle';
import { appStore, groupBalances, myMemberId, useAppStore, useSession } from '@/store';

/** Record a payment between two members. Paying part is fine; paying more shows a warning. */
export default function Settle() {
  const params = useLocalSearchParams<{ id: string; from: string; to: string; amount?: string }>();
  const groups = useAppStore((s) => s.groups);
  const expenses = useAppStore((s) => s.expenses);
  const settlements = useAppStore((s) => s.settlements);
  const personId = useSession((s) => s.me?.id);
  const group = groups[params.id];
  const [text, setText] = useState(
    params.amount && group ? toDecimalString(Number(params.amount), group.currency) : '',
  );

  const balances = useMemo(
    () => groupBalances({ groups, expenses, settlements }, params.id),
    [groups, expenses, settlements, params.id],
  );
  if (!group) return null;

  const myId = myMemberId({ groups, expenses, settlements }, group.id, personId);
  const realName = (id: string) => group.members.find((m) => m.id === id)?.name ?? 'Someone';
  const name = (id: string) => (id === myId ? 'You' : realName(id));
  const amount = parseMoney(text, group.currency);
  const check = amount ? checkPayment(balances, { from: params.from, to: params.to, amount }) : null;

  const record = () => {
    if (!amount) return;
    appStore.getState().addSettlement(group.id, { from: params.from, to: params.to, amount }, myId);
    router.back();
  };

  return (
    <View style={{ flex: 1, backgroundColor: theme.bg }}>
      <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
        <View style={styles.people}>
          <View style={styles.person}>
            <Avatar name={realName(params.from)} size={64} />
            <Text style={styles.personName}>{name(params.from)}</Text>
          </View>
          <Text style={styles.arrow}>→</Text>
          <View style={styles.person}>
            <Avatar name={realName(params.to)} size={64} />
            <Text style={styles.personName}>{name(params.to)}</Text>
          </View>
        </View>

        <View style={styles.amountRow}>
          <Text style={styles.currency}>{group.currency}</Text>
          <TextInput
            style={styles.amount}
            value={text}
            onChangeText={setText}
            keyboardType="decimal-pad"
            inputMode="decimal"
            placeholder="0"
            placeholderTextColor={theme.faint}
            accessibilityLabel="Amount paid"
            autoFocus
          />
        </View>

        {check && !check.ok && (
          <View style={styles.warning}>
            <Pill tone="amber" label="⚠ More than owed" />
            <Text style={styles.warningText}>
              {name(params.from)} only owe{params.from === myId ? '' : 's'} {formatMoney(check.owed, group.currency)}{' '}
              here. The extra {formatMoney(check.excess, group.currency)} will show as owed back. Record it anyway if
              the money has already been paid.
            </Text>
          </View>
        )}
        {check?.ok && amount && amount < Math.min(-(balances[params.from] ?? 0), balances[params.to] ?? 0) && (
          <Text style={styles.note}>Partial payment. The rest stays open.</Text>
        )}
      </ScrollView>
      <StickyBar
        title={amount ? formatMoney(amount, group.currency) : 'Enter an amount'}
        subtitle={`${name(params.from)} → ${name(params.to)}`}
        action={check && !check.ok ? 'Record anyway ›' : 'Record payment ›'}
        onPress={record}
        disabled={!amount}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { padding: 24, paddingBottom: 140, gap: 24 },
  people: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 24, marginTop: 12 },
  person: { alignItems: 'center', gap: 8 },
  personName: { fontWeight: '800', fontSize: 16, color: theme.ink },
  arrow: { fontSize: 28, color: theme.accent, fontWeight: '900' },
  amountRow: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'center', gap: 8 },
  currency: { fontSize: 22, fontWeight: '800', color: theme.sub },
  amount: { fontSize: 48, fontWeight: '900', color: theme.ink, width: 200, textAlign: 'center' },
  warning: { backgroundColor: theme.amberSoft, borderRadius: 16, padding: 14, gap: 8 },
  warningText: { color: theme.ink, lineHeight: 20 },
  note: { color: theme.sub, textAlign: 'center' },
});
