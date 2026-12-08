import * as Clipboard from 'expo-clipboard';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { formatAccountNumber } from '@/lib/accountNumber';

/** The account number in big digits, tap to copy, with the rules for keeping it safe. */
export function AccountNumberCard({ accountNumber, noteColor }: { accountNumber: string; noteColor: string }) {
  const [copied, setCopied] = useState(false);

  const copy = async () => {
    await Clipboard.setStringAsync(accountNumber);
    setCopied(true);
  };

  return (
    <View style={styles.wrap}>
      <Pressable onPress={copy} style={styles.card} accessibilityRole="button" accessibilityLabel="Copy account number">
        <Text style={styles.number} selectable>
          {formatAccountNumber(accountNumber)}
        </Text>
        <Text style={styles.copy}>{copied ? 'Copied' : 'Tap to copy'}</Text>
      </Pressable>
      <View style={styles.notes}>
        <Text style={[styles.note, { color: noteColor }]}>• Save it in your password manager or write it down.</Text>
        <Text style={[styles.note, { color: noteColor }]}>
          • Keep it private. Anyone with this number can get into your account.
        </Text>
        <Text style={[styles.note, { color: noteColor }]}>• There's no way to recover it if you lose it.</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 16 },
  card: {
    backgroundColor: '#1b1d24',
    borderRadius: 16,
    paddingVertical: 28,
    alignItems: 'center',
    gap: 8,
    borderWidth: 1,
    borderColor: '#2c2f3a',
  },
  number: { color: '#f5f5f7', fontSize: 24, fontWeight: '700', letterSpacing: 2, fontVariant: ['tabular-nums'] },
  copy: { color: '#7c9cff', fontWeight: '600' },
  notes: { gap: 6 },
  note: { fontSize: 15, lineHeight: 21 },
});
