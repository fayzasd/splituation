import * as Clipboard from 'expo-clipboard';
import { useState } from 'react';
import { Pressable, StyleSheet, Text } from 'react-native';

import { formatAccountNumber } from '@/lib/accountNumber';

/** The account number in big digits; tap to copy. */
export function AccountNumberCard({ accountNumber }: { accountNumber: string }) {
  const [copied, setCopied] = useState(false);

  const copy = async () => {
    await Clipboard.setStringAsync(accountNumber);
    setCopied(true);
  };

  return (
    <Pressable onPress={copy} style={styles.card} accessibilityRole="button" accessibilityLabel="Copy account number">
      <Text style={styles.number} selectable>
        {formatAccountNumber(accountNumber)}
      </Text>
      <Text style={styles.copy}>{copied ? 'Copied' : 'Tap to copy'}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: '#0e0f13', borderRadius: 16, paddingVertical: 28, alignItems: 'center', gap: 8 },
  number: { color: '#f5f5f7', fontSize: 24, fontWeight: '700', letterSpacing: 2, fontVariant: ['tabular-nums'] },
  copy: { color: '#7c9cff', fontWeight: '600' },
});
