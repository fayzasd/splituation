import { router } from 'expo-router';
import { type ReactNode, useMemo, useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';

import { iconFor } from '@/components/theme';
import { Avatar, Chip, IconTile, Section, StickyBar, theme } from '@/components/ui';
import { buildSplit, type SplitType } from '@/lib/expenseForm';
import { formatMoney, parseMoney, toDecimalString } from '@/lib/money';
import { expenseShares } from '@/lib/split';
import type { Charges } from '@/lib/types';
import { myMemberId, useAppStore, useSession } from '@/store';

const SPLIT_TYPES: { type: SplitType; label: string; hint: string }[] = [
  { type: 'equal', label: 'Equally', hint: 'Tick who shares this.' },
  { type: 'exact', label: 'Exact', hint: 'Type what each person owes (before tax/tip).' },
  { type: 'percent', label: 'Percent', hint: 'Percentages must add up to 100.' },
  { type: 'shares', label: 'Shares', hint: 'e.g. 2 for someone who had twice as much.' },
];

export type ExpenseDraft = { description: string; amountText: string };

/**
 * The add-expense form for one group. `header` goes above the fields (the standalone page puts its
 * group picker there). `initial`/`onDraftChange` let a parent keep the description and amount when
 * the form is re-made for another group.
 */
export function ExpenseForm({
  groupId: id,
  header,
  initial,
  onDraftChange,
}: {
  groupId: string;
  header?: ReactNode;
  initial?: ExpenseDraft;
  onDraftChange?: (draft: ExpenseDraft) => void;
}) {
  const group = useAppStore((s) => s.groups[id]);
  const addExpense = useAppStore((s) => s.addExpense);
  const personId = useSession((s) => s.me?.id);
  const actor = useAppStore((s) => myMemberId(s, id, personId));

  const active = useMemo(() => group?.members.filter((m) => !m.leftAt) ?? [], [group]);
  const [description, setDescriptionState] = useState(initial?.description ?? '');
  const [amountText, setAmountTextState] = useState(initial?.amountText ?? '');
  const setDescription = (t: string) => {
    setDescriptionState(t);
    onDraftChange?.({ description: t, amountText });
  };
  const setAmountText = (t: string) => {
    setAmountTextState(t);
    onDraftChange?.({ description, amountText: t });
  };
  const [payer, setPayer] = useState(actor ?? active[0]?.id ?? '');
  const [severalPayers, setSeveralPayers] = useState(false);
  const [paidText, setPaidText] = useState<Record<string, string>>({});
  const [splitType, setSplitType] = useState<SplitType>('equal');
  const [included, setIncluded] = useState<string[]>(active.map((m) => m.id));
  const [wholeGroup, setWholeGroup] = useState(false);
  const [values, setValues] = useState<Record<string, string>>({});
  const [withCharges, setWithCharges] = useState(false);
  const [chargesText, setChargesText] = useState('');
  const [chargesMode, setChargesMode] = useState<Charges['mode']>('proportional');
  const [submitted, setSubmitted] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  if (!group) return <Text style={styles.error}>This group no longer exists.</Text>;
  const cur = group.currency;
  const name = (m: string) => (m === actor ? 'You' : (group.members.find((x) => x.id === m)?.name ?? '?'));

  // Work out everything from the raw fields.
  const amount = parseMoney(amountText, cur);
  const chargesAmount = withCharges ? (parseMoney(chargesText, cur) ?? 0) : 0;
  const base = amount ? amount - chargesAmount : 0;

  let payers: Record<string, number> = amount ? { [payer]: amount } : {};
  let payersError: string | null = null;
  if (severalPayers) {
    payers = {};
    for (const m of active) {
      const raw = paidText[m.id]?.trim();
      if (!raw) continue;
      const v = parseMoney(raw, cur);
      if (v === null) payersError = `"${raw}" is not a valid amount.`;
      else if (v > 0) payers[m.id] = v;
    }
    const paid = Object.values(payers).reduce((a, b) => a + b, 0);
    if (!payersError && amount && paid !== amount) {
      payersError =
        paid < amount
          ? `${toDecimalString(amount - paid, cur)} of the bill still unpaid.`
          : `${toDecimalString(paid - amount, cur)} more paid than the bill.`;
    }
  }

  const split =
    amount && base > 0
      ? buildSplit({
          type: wholeGroup ? 'equal' : splitType,
          amount: base,
          currency: cur,
          included: wholeGroup ? active.map((m) => m.id) : included,
          values,
        })
      : null;
  const charges: Charges | undefined = chargesAmount ? { amount: chargesAmount, mode: chargesMode } : undefined;
  let preview: Record<string, number> | null = null;
  if (amount && split?.ok && !payersError) {
    try {
      preview = expenseShares({ amount, payers, split: split.split, charges });
    } catch {
      preview = null;
    }
  }

  const problems: string[] = [];
  if (!description.trim()) problems.push('Add a description.');
  if (!amount) problems.push('Enter the total, like 90 or 12.50.');
  else if (base <= 0) problems.push('Tax/tip is more than the bill.');
  else if (split && !split.ok) problems.push(split.error);
  if (payersError) problems.push(payersError);

  const save = () => {
    setSubmitted(true);
    if (problems.length > 0 || !amount || !split?.ok) return;
    try {
      addExpense(
        group.id,
        { description, amount, payers, split: split.split, charges, fullSplit: wholeGroup || undefined },
        actor ?? payer,
      );
      router.back();
    } catch (e) {
      setSaveError(e instanceof Error ? e.message : 'Could not save this expense.');
    }
  };

  const toggle = (m: string) => setIncluded((cur) => (cur.includes(m) ? cur.filter((x) => x !== m) : [...cur, m]));
  const peopleCount = preview ? Object.values(preview).filter((v) => v > 0).length : 0;

  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: theme.bg }}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
        {header}
        <View style={styles.top}>
          <IconTile icon={iconFor(description)} size={56} tinted />
          <TextInput
            style={styles.description}
            placeholder="What was it for?"
            placeholderTextColor={theme.faint}
            value={description}
            onChangeText={setDescription}
            autoFocus
            accessibilityLabel="Description"
          />
        </View>
        <View style={styles.amountRow}>
          <Text style={styles.currency}>{cur}</Text>
          <TextInput
            style={styles.amount}
            placeholder="0"
            placeholderTextColor={theme.faint}
            value={amountText}
            onChangeText={setAmountText}
            keyboardType="decimal-pad"
            inputMode="decimal"
            accessibilityLabel="Total amount"
          />
        </View>

        <Section
          title="Paid by"
          right={
            <View style={styles.toggle}>
              <Text style={styles.toggleText}>Several people</Text>
              <Switch value={severalPayers} onValueChange={setSeveralPayers} trackColor={{ true: theme.accent }} />
            </View>
          }
        >
          {severalPayers ? (
            active.map((m) => (
              <View key={m.id} style={styles.memberRow}>
                <Avatar name={m.name} size={32} />
                <Text style={styles.memberName}>{name(m.id)}</Text>
                <TextInput
                  style={styles.smallInput}
                  placeholder="0"
                  placeholderTextColor={theme.faint}
                  value={paidText[m.id] ?? ''}
                  onChangeText={(t) => setPaidText((v) => ({ ...v, [m.id]: t }))}
                  keyboardType="decimal-pad"
                  inputMode="decimal"
                  accessibilityLabel={`${m.name} paid`}
                />
              </View>
            ))
          ) : (
            <View style={styles.chips}>
              {active.map((m) => (
                <Chip key={m.id} label={name(m.id)} selected={payer === m.id} onPress={() => setPayer(m.id)} />
              ))}
            </View>
          )}
        </Section>

        <Section
          title="Split"
          right={
            <View style={styles.toggle}>
              <Text style={styles.toggleText}>Whole group</Text>
              <Switch value={wholeGroup} onValueChange={setWholeGroup} trackColor={{ true: theme.accent }} />
            </View>
          }
        >
          {wholeGroup ? (
            <Text style={styles.hint}>Split equally between everyone. People who join later can be added to it.</Text>
          ) : (
            <>
              <View style={styles.chips}>
                {SPLIT_TYPES.map((s) => (
                  <Chip
                    key={s.type}
                    label={s.label}
                    selected={splitType === s.type}
                    onPress={() => setSplitType(s.type)}
                  />
                ))}
              </View>
              <Text style={styles.hint}>{SPLIT_TYPES.find((s) => s.type === splitType)?.hint}</Text>
            </>
          )}
          {active.map((m) => (
            <View key={m.id} style={styles.memberRow}>
              <Avatar name={m.name} size={32} />
              {splitType === 'equal' || wholeGroup ? (
                <Pressable style={{ flex: 1 }} onPress={() => !wholeGroup && toggle(m.id)} accessibilityRole="checkbox">
                  <Text style={[styles.memberName, !(wholeGroup || included.includes(m.id)) && { color: theme.faint }]}>
                    {wholeGroup || included.includes(m.id) ? '☑︎' : '☐'} {name(m.id)}
                  </Text>
                </Pressable>
              ) : (
                <>
                  <Text style={styles.memberName}>{name(m.id)}</Text>
                  <TextInput
                    style={styles.smallInput}
                    placeholder={splitType === 'exact' ? '0.00' : splitType === 'percent' ? '%' : '0'}
                    placeholderTextColor={theme.faint}
                    value={values[m.id] ?? ''}
                    onChangeText={(t) => setValues((v) => ({ ...v, [m.id]: t }))}
                    keyboardType="decimal-pad"
                    inputMode="decimal"
                  />
                </>
              )}
              <Text style={styles.share}>{preview?.[m.id] ? formatMoney(preview[m.id], cur) : ''}</Text>
            </View>
          ))}
        </Section>

        <Section
          title="Tax, service & tip"
          right={<Switch value={withCharges} onValueChange={setWithCharges} trackColor={{ true: theme.accent }} />}
        >
          {withCharges && (
            <>
              <View style={styles.memberRow}>
                <Text style={styles.memberName}>Included in the total</Text>
                <TextInput
                  style={styles.smallInput}
                  placeholder="0"
                  placeholderTextColor={theme.faint}
                  value={chargesText}
                  onChangeText={setChargesText}
                  keyboardType="decimal-pad"
                  inputMode="decimal"
                  accessibilityLabel="Tax and tip"
                />
              </View>
              <View style={styles.chips}>
                <Chip
                  label="By what each had"
                  selected={chargesMode === 'proportional'}
                  onPress={() => setChargesMode('proportional')}
                />
                <Chip label="Equally" selected={chargesMode === 'equal'} onPress={() => setChargesMode('equal')} />
              </View>
            </>
          )}
        </Section>

        <View style={{ gap: 6, marginTop: 12 }}>
          {(submitted ? problems : problems.filter((p) => !p.startsWith('Add a') && !p.startsWith('Enter'))).map(
            (p) => (
              <Text key={p} style={submitted ? styles.error : styles.hint}>
                {p}
              </Text>
            ),
          )}
          {saveError && <Text style={styles.error}>{saveError}</Text>}
        </View>
      </ScrollView>

      <StickyBar
        title={amount ? formatMoney(amount, cur) : 'Add expense'}
        subtitle={preview ? `split between ${peopleCount}` : 'fill in the details'}
        action="Save ›"
        onPress={save}
      />
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 18, paddingBottom: 140 },
  top: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  description: {
    flex: 1,
    minWidth: 0,
    fontSize: 20,
    fontWeight: '800',
    color: theme.ink,
    paddingVertical: 8,
    borderBottomWidth: 2,
    borderBottomColor: theme.line,
  },
  amountRow: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'center', gap: 8, marginTop: 20 },
  currency: { fontSize: 20, fontWeight: '800', color: theme.sub },
  amount: { fontSize: 44, fontWeight: '900', color: theme.ink, width: 200, textAlign: 'center' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  toggle: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  toggleText: { color: theme.sub, fontWeight: '700', fontSize: 13 },
  memberRow: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 44 },
  memberName: { flex: 1, fontSize: 16, fontWeight: '600', color: theme.ink },
  smallInput: {
    width: 100,
    textAlign: 'right',
    backgroundColor: theme.surface,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 9,
    fontSize: 16,
    color: theme.ink,
  },
  share: { color: theme.sub, minWidth: 84, textAlign: 'right', fontWeight: '700' },
  hint: { color: theme.sub },
  error: { color: theme.red },
});
