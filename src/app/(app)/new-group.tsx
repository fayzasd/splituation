import { router } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';

import { groupEmoji } from '@/components/theme';
import { Avatar, Chip, EmojiTile, Section, StickyBar, theme } from '@/components/ui';
import { appStore, useSession } from '@/store';

const CURRENCIES = ['AED', 'SAR', 'QAR', 'KWD', 'BHD', 'OMR', 'USD', 'EUR', 'GBP', 'INR'];

export default function NewGroup() {
  const me = useSession((s) => s.me);
  const [name, setName] = useState('');
  const [currency, setCurrency] = useState('AED');
  const [friend, setFriend] = useState('');
  const [friends, setFriends] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  if (!me) return null;

  const addFriend = () => {
    const n = friend.trim();
    if (!n) return;
    setFriends((f) => [...f, n]);
    setFriend('');
  };

  const create = () => {
    try {
      const id = appStore.getState().addGroup({
        name,
        currency,
        me: { name: me.name, personId: me.id },
        memberNames: friend.trim() ? [...friends, friend.trim()] : friends,
      });
      router.replace({ pathname: '/group/[id]', params: { id } });
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not create the group.');
    }
  };

  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: theme.bg }}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
        <View style={styles.nameRow}>
          <EmojiTile emoji={groupEmoji(name || 'group')} size={64} tint={theme.accentSoft} />
          <TextInput
            style={styles.name}
            value={name}
            onChangeText={(t) => {
              setName(t);
              setError(null);
            }}
            placeholder="Group name"
            placeholderTextColor={theme.faint}
            autoFocus
            accessibilityLabel="Group name"
          />
        </View>

        <Section title="Currency">
          <View style={styles.chips}>
            {CURRENCIES.map((c) => (
              <Chip key={c} label={c} selected={currency === c} onPress={() => setCurrency(c)} />
            ))}
          </View>
        </Section>

        <Section title="Who's in?">
          <View style={styles.person}>
            <Avatar name={me.name} />
            <Text style={styles.personName}>{me.name} (you)</Text>
          </View>
          {friends.map((f, i) => (
            <View key={`${f}-${i}`} style={styles.person}>
              <Avatar name={f} />
              <Text style={styles.personName}>{f}</Text>
              <Pressable
                onPress={() => setFriends((all) => all.filter((_, j) => j !== i))}
                accessibilityLabel={`Remove ${f}`}
              >
                <Text style={styles.remove}>✕</Text>
              </Pressable>
            </View>
          ))}
          <View style={styles.addRow}>
            <TextInput
              style={styles.input}
              value={friend}
              onChangeText={setFriend}
              placeholder="Friend's name"
              placeholderTextColor={theme.faint}
              onSubmitEditing={addFriend}
              returnKeyType="done"
              accessibilityLabel="Friend's name"
            />
            <Pressable onPress={addFriend} style={styles.addButton} accessibilityRole="button">
              <Text style={styles.addText}>Add</Text>
            </Pressable>
          </View>
          <Text style={styles.hint}>Friends who aren't on Splituation yet can claim their spot when they join.</Text>
        </Section>

        {error && <Text style={styles.error}>{error}</Text>}
      </ScrollView>
      <StickyBar
        title={name.trim() || 'New group'}
        subtitle={`${friends.length + 1 + (friend.trim() ? 1 : 0)} people · ${currency}`}
        action="Create ›"
        onPress={create}
        disabled={!name.trim()}
      />
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 18, paddingBottom: 140 },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  name: {
    flex: 1,
    minWidth: 0,
    fontSize: 24,
    fontWeight: '800',
    color: theme.ink,
    paddingVertical: 8,
    borderBottomWidth: 2,
    borderBottomColor: theme.line,
  },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  person: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 4 },
  personName: { flex: 1, fontSize: 16, fontWeight: '600', color: theme.ink },
  remove: { color: theme.faint, fontSize: 16, padding: 6 },
  addRow: { flexDirection: 'row', gap: 8, marginTop: 4 },
  input: {
    flex: 1,
    backgroundColor: theme.surface,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 16,
    color: theme.ink,
  },
  addButton: { backgroundColor: theme.accentSoft, borderRadius: 12, paddingHorizontal: 18, justifyContent: 'center' },
  addText: { color: theme.accentDark, fontWeight: '800' },
  hint: { color: theme.sub, fontSize: 13 },
  error: { color: theme.red, marginTop: 12 },
});
