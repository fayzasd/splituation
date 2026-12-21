import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';

import { Button, Chip, colors, Section } from '@/components/ui';
import { formatMoney } from '@/lib/money';
import { buildSplit, parseMoney, type SplitType } from '@/lib/expenseForm';
import { expenseShares } from '@/lib/split';
import { myMemberId, useAppStore, useSession } from '@/store';

const SPLIT_TYPES: { type: SplitType; label: string; hint: string }[] = [
  { type: 'equal', label: 'Equally', hint: 'Tick who shares this.' },
  { type: 'exact', label: 'Exact', hint: 'Type what each person owes.' },
  { type: 'percent', label: 'Percent', hint: 'Percentages must add up to 100.' },
  { type: 'shares', label: 'Shares', hint: 'e.g. 2 for someone who had twice as much.' },
];

export default function AddExpenseScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const group = useAppStore((s) => s.groups[id]);
  const addExpense = useAppStore((s) => s.addExpense);
  const personId = useSession((s) => s.me?.id);
  const actor = useAppStore((s) => myMemberId(s, id, personId));

  const memberIds = useMemo(() => group?.members.map((m) => m.id) ?? [], [group]);
  const [description, setDescription] = useState('');
  const [amountText, setAmountText] = useState('');
  const [paidBy, setPaidBy] = useState(memberIds[0] ?? '');
  const [splitType, setSplitType] = useState<SplitType>('equal');
  const [included, setIncluded] = useState<string[]>(memberIds);
  const [values, setValues] = useState<Record<string, string>>({});
  const [submitted, setSubmitted] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  if (!group) return <Text style={styles.error}>This group no longer exists.</Text>;

  const amount = parseMoney(amountText, group.currency);
  const split = amount ? buildSplit({ type: splitType, amount, currency: group.currency, included, values }) : null;
  const preview =
    split?.ok && amount ? expenseShares({ amount, payers: { [paidBy]: amount }, split: split.split }) : null;

  const problems: string[] = [];
  if (!description.trim()) problems.push('Add a description.');
  if (amount === null || amount === 0) problems.push('Enter an amount, like 12.50.');
  else if (split && !split.ok) problems.push(split.error);

  const save = () => {
    setSubmitted(true);
    if (problems.length > 0 || !amount || !split?.ok) return;
    try {
      addExpense(group.id, { description, amount, payers: { [paidBy]: amount }, split: split.split }, actor ?? paidBy);
      router.back();
    } catch (e) {
      setSaveError(e instanceof Error ? e.message : 'Could not save this expense.');
    }
  };

  const toggle = (memberId: string) =>
    setIncluded((cur) => (cur.includes(memberId) ? cur.filter((x) => x !== memberId) : [...cur, memberId]));

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
        <TextInput
          style={styles.input}
          placeholder="What was it for?"
          value={description}
          onChangeText={setDescription}
          autoFocus
          returnKeyType="next"
        />
        <TextInput
          style={[styles.input, styles.amount]}
          placeholder={`0.00 ${group.currency}`}
          value={amountText}
          onChangeText={setAmountText}
          keyboardType="decimal-pad"
          inputMode="decimal"
        />

        <Section title="Paid by">
          <View style={styles.chips}>
            {group.members.map((m) => (
              <Chip key={m.id} label={m.name} selected={paidBy === m.id} onPress={() => setPaidBy(m.id)} />
            ))}
          </View>
        </Section>

        <Section title="Split">
          <View style={styles.chips}>
            {SPLIT_TYPES.map((s) => (
              <Chip key={s.type} label={s.label} selected={splitType === s.type} onPress={() => setSplitType(s.type)} />
            ))}
          </View>
          <Text style={styles.muted}>{SPLIT_TYPES.find((s) => s.type === splitType)?.hint}</Text>

          {group.members.map((m) => (
            <View key={m.id} style={styles.memberRow}>
              {splitType === 'equal' ? (
                <Chip label={m.name} selected={included.includes(m.id)} onPress={() => toggle(m.id)} />
              ) : (
                <>
                  <Text style={styles.memberName}>{m.name}</Text>
                  <TextInput
                    style={[styles.input, styles.memberInput]}
                    placeholder={splitType === 'exact' ? '0.00' : splitType === 'percent' ? '%' : '0'}
                    value={values[m.id] ?? ''}
                    onChangeText={(t) => setValues((v) => ({ ...v, [m.id]: t }))}
                    keyboardType="decimal-pad"
                    inputMode="decimal"
                  />
                </>
              )}
              <Text style={styles.share}>{preview?.[m.id] ? formatMoney(preview[m.id], group.currency) : ''}</Text>
            </View>
          ))}
        </Section>

        <View style={styles.footer}>
          {submitted &&
            problems.map((p) => (
              <Text key={p} style={styles.error}>
                {p}
              </Text>
            ))}
          {!submitted && amount && split && !split.ok ? <Text style={styles.muted}>{split.error}</Text> : null}
          <Button label="Save expense" onPress={save} />
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 16, paddingBottom: 48, gap: 12 },
  input: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 16,
    color: colors.text,
    backgroundColor: '#fff',
  },
  amount: { fontSize: 28, fontWeight: '600' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  memberRow: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 44 },
  memberName: { flex: 1, fontSize: 16, color: colors.text },
  memberInput: { width: 110, textAlign: 'right' },
  share: { marginLeft: 'auto', color: colors.muted, minWidth: 80, textAlign: 'right' },
  muted: { color: colors.muted },
  error: { color: colors.error },
  footer: { gap: 8, marginTop: 16 },
});
