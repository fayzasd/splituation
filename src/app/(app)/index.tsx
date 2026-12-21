import { router } from 'expo-router';
import { useMemo } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { groupIcon, tabular } from '@/components/theme';
import {
  Avatar,
  AvatarStack,
  Banner,
  Button,
  Card,
  Icon,
  IconChip,
  IconTile,
  Pill,
  StickyBar,
  theme,
  type,
} from '@/components/ui';
import { formatMoney } from '@/lib/money';
import { appStore, myGroups, myTotals, nettedPayments, shouldNudgeBackup, useAppStore, useSession } from '@/store';
import { loadDemoData } from '@/store/demoData';

export default function Home() {
  const insets = useSafeAreaInsets();
  const groups = useAppStore((s) => s.groups);
  const expenses = useAppStore((s) => s.expenses);
  const settlements = useAppStore((s) => s.settlements);
  const me = useSession((s) => s.me);

  const view = useMemo(() => {
    const data = { groups, expenses, settlements };
    const mine = myGroups(data, me?.id);
    return { mine, totals: myTotals(mine), netted: nettedPayments(data, me?.id ?? '') };
  }, [groups, expenses, settlements, me?.id]);

  if (!me) return null;
  const main = view.totals[0] ?? { currency: 'AED', owed: 0, owe: 0 };
  const owing = view.mine.filter((g) => g.balance < 0);
  const owingTotal = owing.reduce((s, g) => s - g.balance, 0);
  const invitesLeft = me.invites.filter((i) => !i.sharedAt).length;
  const nudge = shouldNudgeBackup(me, view.mine.length);
  const active = view.mine.filter((g) => g.balance !== 0).length;
  const personName = (personId: string) =>
    Object.values(groups)
      .flatMap((g) => g.members)
      .find((m) => m.personId === personId)?.name ?? 'them';

  // Straight to the form when there's only one group; a picker when there are several; make one first when none.
  const addExpense = () => {
    if (view.mine.length === 0) router.push('/new-group');
    else if (view.mine.length === 1)
      router.push({ pathname: '/group/[id]/add-expense', params: { id: view.mine[0].group.id } });
    else router.push('/pick-group');
  };

  return (
    <View style={styles.screen}>
      <ScrollView contentContainerStyle={{ paddingTop: insets.top, paddingBottom: 120 }}>
        {/* Greeting, and the avatar that opens invites and account */}
        <View style={styles.header}>
          <View style={{ gap: theme.space.xs }}>
            <Text style={[type.labelMd, { color: theme.sub }]}>Splituation</Text>
            <Text style={[type.displayLgMobile, { color: theme.ink }]}>Hey, {me.name}</Text>
          </View>
          <Pressable
            onPress={() => router.push('/invites')}
            accessibilityRole="button"
            accessibilityLabel={`Open invites and account (${invitesLeft} invites left)`}
            style={({ pressed }) => pressed && { transform: [{ scale: 0.95 }] }}
          >
            <Avatar name={me.name} size={44} dark dot={invitesLeft > 0} />
          </Pressable>
        </View>

        <View style={styles.main}>
          {/* Balance hero */}
          <Card>
            <View style={styles.rowBetween}>
              <Text style={[type.labelMd, { color: theme.sub }]}>Overall balance</Text>
              <View style={styles.currencyTag}>
                <Text style={[type.labelSm, tabular, { color: theme.ink }]}>{main.currency}</Text>
              </View>
            </View>
            <View style={styles.balanceGrid}>
              <View style={[styles.balanceTile, { backgroundColor: theme.greenSoft }]}>
                <Text style={[type.labelSm, { color: theme.ink }]}>You're owed</Text>
                <Text style={[type.headlineMd, tabular, { color: theme.ink }]} numberOfLines={1} adjustsFontSizeToFit>
                  {formatMoney(main.owed, main.currency)}
                </Text>
              </View>
              <View style={[styles.balanceTile, { backgroundColor: theme.redSoft }]}>
                <Text style={[type.labelSm, { color: theme.ink }]}>You owe</Text>
                <Text style={[type.headlineMd, tabular, { color: theme.ink }]} numberOfLines={1} adjustsFontSizeToFit>
                  {formatMoney(main.owe, main.currency)}
                </Text>
              </View>
            </View>
            {view.totals.length > 1 && (
              <Text style={[type.bodySm, { color: theme.sub }]}>
                Also{' '}
                {view.totals
                  .slice(1)
                  .map(
                    (t) =>
                      `${t.currency}: owed ${formatMoney(t.owed, t.currency)}, owe ${formatMoney(t.owe, t.currency)}`,
                  )
                  .join(' · ')}
              </Text>
            )}
          </Card>

          {/* Quick actions */}
          <ScrollView
            // "Try demo" drops out once you have groups: start the row fresh so it isn't left part-scrolled.
            key={view.mine.length === 0 ? 'new' : 'member'}
            horizontal
            showsHorizontalScrollIndicator={false}
            style={styles.quickScroll}
            contentContainerStyle={styles.quick}
          >
            <IconChip icon="add-card" label="Add expense" onPress={addExpense} />
            <IconChip icon="group-add" label="New group" onPress={() => router.push('/new-group')} />
            <IconChip
              icon="confirmation-number"
              label={`Invites (${invitesLeft})`}
              onPress={() => router.push('/invites')}
            />
            <IconChip icon="key" label="Back up" onPress={() => router.push('/account')} />
            {view.mine.length === 0 && (
              <IconChip icon="auto-awesome" label="Try demo" onPress={() => loadDemoData(appStore, me)} />
            )}
          </ScrollView>

          {nudge && (
            <Banner
              icon="shield-lock-outline"
              title="Back up your account"
              text="Save your 16-digit number in case you switch phones."
              action="Save"
              onPress={() => router.push('/account')}
            />
          )}

          {/* One payment instead of several, across groups */}
          {view.netted.map((n) => {
            const iPay = n.fromPerson === me.id;
            const other = personName(iPay ? n.toPerson : n.fromPerson);
            return (
              <Card key={`${n.fromPerson}-${n.toPerson}-${n.currency}`} tone="accent">
                <View style={{ flexDirection: 'row', gap: theme.space.md, alignItems: 'flex-start' }}>
                  <View style={styles.bolt}>
                    <Icon name="bolt" size={20} color={theme.ink} />
                  </View>
                  <View style={{ flex: 1, gap: theme.space.xs }}>
                    <Text style={[type.titleMd, { color: theme.ink }]}>
                      One payment {iPay ? 'to' : 'from'} {other} instead of {n.parts.length}
                    </Text>
                    <Text style={[type.bodySm, { color: theme.sub }]}>
                      {n.amount === 0 ? (
                        'Your groups cancel out. Nobody needs to pay.'
                      ) : (
                        <>
                          {iPay ? 'You pay ' : `${other} pays you `}
                          <Text style={[tabular, { color: theme.ink, fontFamily: 'InstrumentSans_700Bold' }]}>
                            {formatMoney(n.amount, n.currency)}
                          </Text>
                          , combining {n.parts.map((p) => p.groupName).join(' and ')}.
                        </>
                      )}
                    </Text>
                  </View>
                </View>
                <View style={{ alignItems: 'flex-end' }}>
                  <Button
                    label="Record as settled"
                    variant="dark"
                    onPress={() => appStore.getState().recordNettedPayment(n)}
                  />
                </View>
              </Card>
            );
          })}

          {/* Groups */}
          <View style={{ gap: theme.space.md }}>
            <View style={styles.rowBetween}>
              <Text style={[type.titleLg, { color: theme.ink }]}>Your groups</Text>
              {view.mine.length > 0 && (
                <Text style={[type.labelMd, tabular, { color: theme.sub }]}>{active} active</Text>
              )}
            </View>

            {view.mine.length === 0 ? (
              <Card style={{ alignItems: 'center', paddingVertical: theme.space.xl }}>
                <IconTile icon="groups" size={56} tinted />
                <Text style={[type.titleLg, { color: theme.ink }]}>No groups yet</Text>
                <Text style={[type.bodySm, { color: theme.sub, textAlign: 'center' }]}>
                  Start one for a trip, your flat or tonight's dinner.
                </Text>
                <Button
                  label="Create a group"
                  onPress={() => router.push('/new-group')}
                  style={{ alignSelf: 'stretch' }}
                />
                <Button
                  label="Explore with demo data"
                  variant="outline"
                  onPress={() => loadDemoData(appStore, me)}
                  style={{ alignSelf: 'stretch' }}
                />
              </Card>
            ) : (
              view.mine.map(({ group, balance, total }, i) => (
                <Pressable
                  key={group.id}
                  onPress={() => router.push({ pathname: '/group/[id]', params: { id: group.id } })}
                  accessibilityRole="button"
                  style={({ pressed }) => [
                    styles.groupCard,
                    pressed && { transform: [{ scale: 0.99 }], backgroundColor: theme.surface },
                  ]}
                >
                  <IconTile icon={groupIcon(group.name)} tinted={i === 0} />
                  <View style={{ flex: 1, minWidth: 0, gap: theme.space.sm }}>
                    <View style={styles.rowBetween}>
                      <Text style={[type.titleMd, { color: theme.ink, flexShrink: 1 }]} numberOfLines={1}>
                        {group.name}
                      </Text>
                      <AvatarStack names={group.members.filter((m) => m.personId !== me.id).map((m) => m.name)} />
                    </View>
                    <View style={styles.metaRow}>
                      <Text style={[type.bodySm, tabular, { color: theme.sub }]} numberOfLines={1}>
                        {group.members.length} people · {formatMoney(total, group.currency)}
                      </Text>
                      {balance > 0 ? (
                        <Pill tone="green" label={`you get ${formatMoney(balance, group.currency)}`} />
                      ) : balance < 0 ? (
                        <Pill tone="red" label={`you owe ${formatMoney(-balance, group.currency)}`} />
                      ) : (
                        <Pill label="settled ✓" />
                      )}
                    </View>
                  </View>
                </Pressable>
              ))
            )}
          </View>
        </View>
      </ScrollView>

      {owing.length > 0 ? (
        <StickyBar
          title={`You owe ${formatMoney(owingTotal, owing[0].group.currency)} in ${owing.length} group${owing.length > 1 ? 's' : ''}`}
          action="Settle up ›"
          onPress={() => router.push({ pathname: '/group/[id]', params: { id: owing[0].group.id, tab: 'balances' } })}
        />
      ) : view.mine.length > 0 ? (
        <StickyBar action="＋ New group" onPress={() => router.push('/new-group')} />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: theme.bg },
  header: {
    paddingHorizontal: theme.space.page,
    paddingTop: theme.space.lg,
    paddingBottom: theme.space.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: theme.space.md,
  },
  main: { paddingHorizontal: theme.space.page, gap: theme.space.lg },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: theme.space.sm },
  currencyTag: {
    paddingHorizontal: theme.space.sm,
    paddingVertical: theme.space.xs,
    borderRadius: theme.radius.full,
    backgroundColor: theme.surface,
  },
  balanceGrid: { flexDirection: 'row', gap: theme.space.md },
  balanceTile: { flex: 1, borderRadius: theme.radius.base, padding: theme.space.md, gap: theme.space.xs },
  quickScroll: { marginHorizontal: -theme.space.page, flexGrow: 0 },
  quick: { gap: theme.space.sm, paddingBottom: theme.space.xs, paddingHorizontal: theme.space.page },
  metaRow: { alignItems: 'flex-start', gap: theme.space.sm },
  bolt: {
    width: 40,
    height: 40,
    borderRadius: theme.radius.base,
    backgroundColor: theme.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  groupCard: {
    backgroundColor: theme.card,
    borderWidth: 1,
    borderColor: theme.line,
    borderRadius: theme.radius.xl,
    padding: theme.space.lg,
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.space.md,
  },
});
