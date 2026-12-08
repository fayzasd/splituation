import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  Text,
  TextInput,
} from 'react-native';

import { entry, entryStyles as s } from '@/components/entry';
import { redeemErrorMessage, type RedeemResult } from '@/services/inviteService';
import { sessionStore, useSession } from '@/store';

type Reason = Extract<RedeemResult, { ok: false }>['reason'];
const REASONS: Reason[] = ['malformed', 'unknown', 'used', 'offline'];

export default function Join() {
  const { code } = useLocalSearchParams<{ code: string }>();
  const [name, setName] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const ready = name.trim().length > 0 && !busy;
  const isIn = useSession((st) => st.status === 'in');
  if (isIn) return <Redirect href="/" />;
  if (!code) return <Redirect href="/welcome" />;

  const join = async () => {
    if (!ready) return;
    setBusy(true);
    setError(null);
    try {
      await sessionStore.getState().join({ code, name });
      // Clear the entry screens from history so Back can't return to them.
      if (router.canDismiss()) router.dismissAll();
      router.replace('/');
    } catch (e) {
      const message = e instanceof Error ? e.message : '';
      setError(
        REASONS.includes(message as Reason)
          ? redeemErrorMessage(message as Reason)
          : message || 'Something went wrong. Try again.',
      );
      setBusy(false);
    }
  };

  return (
    <KeyboardAvoidingView style={s.screen} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={s.content} keyboardShouldPersistTaps="handled">
        <Text style={s.eyebrow}>Invite accepted</Text>
        <Text style={[s.title, { fontSize: 32 }]}>What should friends call you?</Text>
        <Text style={s.subtitle}>This is the name your groups will see. No email, no password.</Text>

        <TextInput
          style={s.field}
          value={name}
          onChangeText={(t) => {
            setName(t);
            setError(null);
          }}
          placeholder="Your name"
          placeholderTextColor="#4a4c57"
          autoFocus
          autoCapitalize="words"
          autoComplete="name"
          textContentType="givenName"
          maxLength={40}
          returnKeyType="done"
          onSubmitEditing={join}
          accessibilityLabel="Your name"
        />
        {error && <Text style={s.error}>{error}</Text>}

        <Pressable
          style={({ pressed }) => [s.button, (!ready || pressed) && { opacity: ready ? 0.85 : 0.35 }]}
          onPress={join}
          disabled={!ready}
          accessibilityRole="button"
        >
          {busy ? <ActivityIndicator color={entry.bg} /> : <Text style={s.buttonText}>I'm in</Text>}
        </Pressable>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
