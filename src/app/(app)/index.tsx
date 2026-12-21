import { router } from 'expo-router';
import { useMemo } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { groupEmoji } from '@/components/theme';
import { Avatar, AvatarStack, Button, EmojiTile, Pill, Section, StickyBar, theme } from '@/components/ui';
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
  const main = view.totals[0];
  const owing = view.mine.filter((g) => g.balance < 0);
  const nudge = shouldNudgeBackup(me, view.mine.length);
  const nameOf = (personId: string) =>
    Object.values(groups)
      .flatMap((g) => g.members)
      .find((m) => m.personId === personId)?.name ?? 'them';

  return (
    <View style={{ flex: 1, backgroundColor: theme.bg }}>
      <ScrollView contentContainerStyle={[styles.container, { paddingTop: insets.top + 12, paddingBottom: 140 }]}>
        {/* Top bar */}
        <View style={styles.topBar}>
          <View>
            <Text style={styles.brand}>splituation</Text>
            <Text style={styles.hello}>Hi {me.name} 👋</Text>
          </View>
          <Pressable onPress={() => router.push('/invites')} accessibilityLabel="Your invites and account">
            <Avatar name={me.name} size={42} />
          </Pressable>
        </View>

        {/* Balance hero */}
        <View style={styles.hero}>
          <View style={styles.heroCol}>
            <Text style={styles.heroLabel}>You're owed</Text>
            <Text style={styles.heroValue} adjustsFontSizeToFit numberOfLines={2}>
              {formatMoney(main?.owed ?? 0, main?.currency ?? 'AED')}
            </Text>
          </View>
          <View style={styles.heroDivider} />
          <View style={styles.heroCol}>
            <Text style={styles.heroLabel}>You owe</Text>
            <Text style={styles.heroValue} adjustsFontSizeToFit numberOfLines={2}>
              {formatMoney(main?.owe ?? 0, main?.currency ?? 'AED')}
            </Text>
          </View>
        </View>
        {view.totals.length > 1 && (
          <Text style={styles.otherCurrencies}>
            Also:{' '}
            {view.totals
              .slice(1)
              .map((t) => `owed ${formatMoney(t.owed, t.currency)}, owe ${formatMoney(t.owe, t.currency)}`)
              .join(' · ')}
          </Text>
        )}

        {/* Quick actions */}
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.tiles}>
          {[
            { emoji: '➕', label: 'New group', go: () => router.push('/new-group') },
            { emoji: '🎟️', label: 'Invite friends', go: () => router.push('/invites') },
            { emoji: '🔐', label: 'Back up', go: () => router.push('/account') },
            ...(view.mine.length === 0
              ? [{ emoji: '✨', label: 'Try demo', go: () => loadDemoData(appStore, me) }]
              : []),
          ].map((t) => (
            <Pressable key={t.label} onPress={t.go} style={styles.tile} accessibilityRole="button">
              <Text style={styles.tileEmoji}>{t.emoji}</Text>
              <Text style={styles.tileLabel}>{t.label}</Text>
            </Pressable>
          ))}
        </ScrollView>

        {nudge && (
          <Pressable onPress={() => router.push('/account')} style={styles.banner}>
            <Text style={styles.bannerEmoji}>🔐</Text>
            <View style={{ flex: 1 }}>
              <Text style={styles.bannerTitle}>Back up your account</Text>
              <Text style={styles.bannerText}>Save your account number to use Splituation on a new phone.</Text>
            </View>
            <Text style={styles.chev}>›</Text>
          </Pressable>
        )}

        {/* Combine payments across groups */}
        {view.netted.map((n) => {
          const iPay = n.fromPerson === me.id;
          const other = nameOf(iPay ? n.toPerson : n.fromPerson);
          return (
            <View key={`${n.fromPerson}-${n.toPerson}-${n.currency}`} style={styles.netted}>
              <Text style={styles.nettedTitle}>
                ⚡ One payment {iPay ? 'to' : 'from'} {other} instead of {n.parts.length}
              </Text>
              <Text style={styles.nettedText}>
                {n.amount === 0
                  ? `Your groups cancel out. Nobody pays anything.`
                  : `${iPay ? 'You pay' : `${other} pays you`} ${formatMoney(n.amount, n.currency)}, combining ${n.parts
                      .map((p) => p.groupName)
                      .join(' and ')}.`}
              </Text>
              <Button
                label="Record as settled"
                variant="soft"
                onPress={() => appStore.getState().recordNettedPayment(n)}
                style={{ marginTop: 6, paddingVertical: 11 }}
              />
            </View>
          );
        })}

        {/* Groups */}
        <Section title="Your groups">
          {view.mine.length === 0 ? (
            <View style={styles.empty}>
              <Text style={styles.emptyEmoji}>🍽️</Text>
              <Text style={styles.emptyTitle}>No groups yet</Text>
              <Text style={styles.emptyText}>Start one for a trip, your flat or tonight's dinner.</Text>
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
            </View>
          ) : (
            view.mine.map(({ group, balance, total }) => (
              <Pressable
                key={group.id}
                onPress={() => router.push({ pathname: '/group/[id]', params: { id: group.id } })}
                style={({ pressed }) => [styles.card, pressed && { opacity: 0.9 }]}
              >
                <EmojiTile emoji={groupEmoji(group.name)} size={64} tint={theme.accentSoft} />
                <View style={{ flex: 1, gap: 6 }}>
                  <Text style={styles.cardTitle} numberOfLines={1}>
                    {group.name}
                  </Text>
                  <Text style={styles.cardSub}>
                    {group.members.length} people · {formatMoney(total, group.currency)} spent
                  </Text>
                  <View style={styles.cardRow}>
                    <AvatarStack names={group.members.map((m) => m.name)} />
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
        </Section>
      </ScrollView>

      {owing.length > 0 ? (
        <StickyBar
          title={`You owe ${formatMoney(
            owing.reduce((s, g) => s - g.balance, 0),
            owing[0].group.currency,
          )}`}
          subtitle={`in ${owing.length} group${owing.length > 1 ? 's' : ''}`}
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
  container: { paddingHorizontal: 18, gap: 16 },
  topBar: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  brand: { color: theme.accent, fontWeight: '900', fontSize: 14, letterSpacing: 0.5 },
  hello: { fontSize: 26, fontWeight: '900', color: theme.ink, letterSpacing: -0.5 },
  hero: { backgroundColor: theme.ink, borderRadius: 22, paddingVertical: 20, paddingHorizontal: 18, flexDirection: 'row', alignItems: 'center' },
  heroCol: { flex: 1, gap: 4 },
  heroDivider: { width: 1, alignSelf: 'stretch', backgroundColor: 'rgba(255,255,255,0.15)', marginHorizontal: 12 },
  heroLabel: { color: 'rgba(255,255,255,0.65)', fontWeight: '700', fontSize: 13 },
  heroValue: { color: '#fff', fontWeight: '900', fontSize: 18, letterSpacing: -0.3 },
  otherCurrencies: { color: theme.sub, fontSize: 12, marginTop: -8 },
  tiles: { gap: 10 },
  tile: {
    width: 92,
    backgroundColor: theme.surface,
    borderRadius: 18,
    paddingVertical: 14,
    alignItems: 'center',
    gap: 6,
  },
  tileEmoji: { fontSize: 26 },
  tileLabel: { fontSize: 12, fontWeight: '700', color: theme.ink, textAlign: 'center' },
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: theme.accentSoft,
    borderRadius: 16,
    padding: 14,
  },
  bannerEmoji: { fontSize: 24 },
  bannerTitle: { fontWeight: '800', color: theme.ink },
  bannerText: { color: theme.sub, fontSize: 13 },
  chev: { fontSize: 26, color: theme.accent, fontWeight: '700' },
  netted: { borderWidth: 1.5, borderColor: theme.accent, borderStyle: 'dashed', borderRadius: 16, padding: 14, gap: 4 },
  nettedTitle: { fontWeight: '800', color: theme.ink, fontSize: 15 },
  nettedText: { color: theme.sub, lineHeight: 19 },
  card: { flexDirection: 'row', gap: 14, alignItems: 'center', paddingVertical: 6 },
  cardTitle: { fontSize: 17, fontWeight: '800', color: theme.ink },
  cardSub: { color: theme.sub, fontSize: 13 },
  cardRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  empty: {
    alignItems: 'center',
    gap: 10,
    paddingVertical: 24,
    backgroundColor: theme.surface,
    borderRadius: 20,
    padding: 18,
  },
  emptyEmoji: { fontSize: 44 },
  emptyTitle: { fontSize: 18, fontWeight: '800', color: theme.ink },
  emptyText: { color: theme.sub, textAlign: 'center', marginBottom: 6 },
});
