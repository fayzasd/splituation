import { ScrollView, StyleSheet, Text } from 'react-native';

import { AccountNumberCard } from '@/components/AccountNumberCard';
import { colors } from '@/components/ui';
import { useSession } from '@/store';

export default function AccountNumber() {
  const me = useSession((s) => s.me);
  if (!me) return null;

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <Text style={styles.lead}>
        Your account number is all you need to log in on another phone. No email, no password.
      </Text>
      <AccountNumberCard accountNumber={me.accountNumber} noteColor={colors.muted} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 20, gap: 16 },
  lead: { fontSize: 16, lineHeight: 22, color: colors.text },
});
