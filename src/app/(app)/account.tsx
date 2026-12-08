import { router } from 'expo-router';
import { Alert, Pressable, ScrollView, Share, StyleSheet, Text, View } from 'react-native';

import { AccountNumberCard } from '@/components/AccountNumberCard';
import { Button, colors } from '@/components/ui';
import { formatAccountNumber } from '@/lib/accountNumber';
import { sessionStore, useSession } from '@/store';

/** Back up the account number so it can be used on a new phone. */
export default function AccountNumber() {
  const me = useSession((s) => s.me);
  if (!me) return null;

  const share = async () => {
    try {
      await Share.share({ message: `My Splituation account number: ${formatAccountNumber(me.accountNumber)}` });
    } catch {
      Alert.alert("Couldn't open sharing", 'Tap the number to copy it instead.');
    }
  };

  const saved = async () => {
    await sessionStore.getState().markBackedUp();
    if (router.canGoBack()) router.back();
  };

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <Text style={styles.lead}>
        This phone remembers you, so you never need to type this here. It's how you get back in on a new phone or after
        reinstalling the app.
      </Text>

      <AccountNumberCard accountNumber={me.accountNumber} />

      <Pressable onPress={share} style={styles.secondary} accessibilityRole="button">
        <Text style={styles.secondaryText}>Save to Notes or a password manager</Text>
      </Pressable>

      <View style={styles.notes}>
        <Text style={styles.note}>• Keep it private. Anyone with this number can get into your account.</Text>
        <Text style={styles.note}>• There's no email to recover it, so keep a copy outside this phone.</Text>
      </View>

      {me.backedUpAt ? (
        <Text style={styles.done}>✓ Backed up on {new Date(me.backedUpAt).toLocaleDateString()}</Text>
      ) : (
        <Button label="I've saved it" onPress={saved} />
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 20, gap: 16 },
  lead: { fontSize: 16, lineHeight: 22, color: colors.text },
  secondary: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 10,
    paddingVertical: 14,
    alignItems: 'center',
  },
  secondaryText: { color: colors.primary, fontSize: 16, fontWeight: '600' },
  notes: { gap: 6 },
  note: { color: colors.muted, fontSize: 15, lineHeight: 21 },
  done: { color: colors.owed, textAlign: 'center', fontSize: 15, fontWeight: '600' },
});
