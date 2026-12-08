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

import { AccountNumberCard } from '@/components/AccountNumberCard';
import { entry, entryStyles as s } from '@/components/entry';
import { redeemErrorMessage, type RedeemResult } from '@/services/inviteService';
import { sessionStore, type Me } from '@/store';

type Reason = Extract<RedeemResult, { ok: false }>['reason'];
const REASONS: Reason[] = ['malformed', 'unknown', 'used', 'offline'];

/** Joining, in two steps: your name, then your account number to save. */
export default function Join() {
  const { code } = useLocalSearchParams<{ code: string }>();
  const [name, setName] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [prepared, setPrepared] = useState<Me | null>(null);

  if (!code) return <Redirect href="/welcome" />;

  const ready = name.trim().length > 0 && !busy;

  const createAccount = async () => {
    if (!ready) return;
    setBusy(true);
    setError(null);
    try {
      setPrepared(await sessionStore.getState().prepareAccount({ code, name }));
    } catch (e) {
      const message = e instanceof Error ? e.message : '';
      setError(
        REASONS.includes(message as Reason)
          ? redeemErrorMessage(message as Reason)
          : message || 'Something went wrong. Try again.',
      );
    }
    setBusy(false);
  };

  const enter = async () => {
    if (!prepared || busy) return;
    setBusy(true);
    try {
      await sessionStore.getState().commitAccount(prepared);
      // Clear the entry screens from history so Back can't return to them.
      if (router.canDismiss()) router.dismissAll();
      router.replace('/');
    } catch {
      setError("Couldn't save your account on this phone. Try again.");
      setBusy(false);
    }
  };

  if (prepared) {
    return (
      <ScrollView style={s.screen} contentContainerStyle={s.content}>
        <Text style={s.eyebrow}>Welcome in, {prepared.name}</Text>
        <Text style={[s.title, { fontSize: 32 }]}>Save your account number</Text>
        <Text style={s.subtitle}>It's all you need to log in on another phone. No email, no password.</Text>
        <AccountNumberCard accountNumber={prepared.accountNumber} noteColor={entry.muted} />
        {error && <Text style={s.error}>{error}</Text>}
        <Pressable
          style={({ pressed }) => [s.button, pressed && { opacity: 0.85 }]}
          onPress={enter}
          disabled={busy}
          accessibilityRole="button"
        >
          {busy ? <ActivityIndicator color={entry.bg} /> : <Text style={s.buttonText}>I've saved it</Text>}
        </Pressable>
      </ScrollView>
    );
  }

  return (
    <KeyboardAvoidingView style={s.screen} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={s.content} keyboardShouldPersistTaps="handled">
        <Text style={s.eyebrow}>Invite accepted</Text>
        <Text style={[s.title, { fontSize: 32 }]}>What should friends call you?</Text>
        <Text style={s.subtitle}>This is the name your groups will see.</Text>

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
          onSubmitEditing={createAccount}
          accessibilityLabel="Your name"
        />
        {error && <Text style={s.error}>{error}</Text>}

        <Pressable
          style={({ pressed }) => [s.button, (!ready || pressed) && { opacity: ready ? 0.85 : 0.35 }]}
          onPress={createAccount}
          disabled={!ready}
          accessibilityRole="button"
        >
          {busy ? <ActivityIndicator color={entry.bg} /> : <Text style={s.buttonText}>Continue</Text>}
        </Pressable>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
