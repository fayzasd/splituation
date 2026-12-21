import { router } from 'expo-router';
import type { ComponentProps } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { Avatar, Banner, Card, Icon, IconTile, theme, type } from '@/components/ui';
import { formatAccountNumber } from '@/lib/accountNumber';
import { useSession } from '@/store';

/** Opened from the avatar on Home: your profile, backing up your account and your invites. */
export default function Settings() {
  const me = useSession((s) => s.me);
  if (!me) return null;
  const invitesLeft = me.invites.filter((i) => !i.sharedAt).length;
  const last4 = formatAccountNumber(me.accountNumber).slice(-4);

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <View style={styles.profile}>
        <Avatar name={me.name} size={72} dark />
        <Text style={[type.headlineMd, { color: theme.ink }]}>{me.name}</Text>
      </View>

      {!me.backedUpAt && (
        <Banner
          icon="shield-lock-outline"
          title="Back up your account"
          text="Save your 16-digit number in case you switch phones."
          action="Save"
          onPress={() => router.push('/account')}
        />
      )}

      <View style={{ gap: theme.space.sm }}>
        <Text style={[type.labelLg, { color: theme.sub }]}>Account</Text>
        <Card style={{ padding: 0 }}>
          <Row
            icon="key"
            title="Account number"
            sub={
              me.backedUpAt
                ? `•••• ${last4} · backed up ${new Date(me.backedUpAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}`
                : `•••• ${last4} · not backed up yet`
            }
            warn={!me.backedUpAt}
            onPress={() => router.push('/account')}
          />
          <View style={styles.divider} />
          <Row
            icon="confirmation-number"
            title="Invites"
            sub={invitesLeft === 1 ? '1 invite left' : `${invitesLeft} invites left`}
            onPress={() => router.push('/invites')}
          />
        </Card>
      </View>
    </ScrollView>
  );
}

function Row({
  icon,
  title,
  sub,
  warn,
  onPress,
}: {
  icon: ComponentProps<typeof IconTile>['icon'];
  title: string;
  sub: string;
  warn?: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      style={({ pressed }) => [styles.row, pressed && { backgroundColor: theme.surface }]}
    >
      <IconTile icon={icon} size={40} tinted={warn} />
      <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
        <Text style={[type.titleMd, { color: theme.ink }]}>{title}</Text>
        <Text style={[type.bodySm, { color: warn ? theme.accentDark : theme.sub }]} numberOfLines={1}>
          {sub}
        </Text>
      </View>
      <Icon name="chevron-right" size={22} color={theme.sub} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  container: { padding: theme.space.page, gap: theme.space.xl },
  profile: { alignItems: 'center', gap: theme.space.md, paddingTop: theme.space.md },
  row: { flexDirection: 'row', alignItems: 'center', gap: theme.space.md, padding: theme.space.md },
  divider: { height: 1, backgroundColor: theme.line, marginLeft: 64 },
});
