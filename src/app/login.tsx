import { router } from 'expo-router';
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
import { sessionStore } from '@/store';

/** Show what is typed as 1234 5678 9012 3456, digits only. */
function formatWhileTyping(text: string): string {
  return text
    .replace(/\D/g, '')
    .slice(0, 16)
    .replace(/(\d{4})(?=\d)/g, '$1 ');
}

const MESSAGES: Record<string, string> = {
  malformed: "That number doesn't look right. Check each digit.",
  not_found: "We couldn't find an account with that number.",
  offline: "Couldn't reach Splituation. Check your connection and try again.",
};

export default function LogIn() {
  const [text, setText] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const complete = text.replace(/\s/g, '').length === 16;

  const logIn = async () => {
    if (!complete || busy) return;
    setBusy(true);
    setError(null);
    try {
      await sessionStore.getState().logIn(text);
      if (router.canDismiss()) router.dismissAll();
      router.replace('/');
    } catch (e) {
      setError(MESSAGES[e instanceof Error ? e.message : ''] ?? 'Something went wrong. Try again.');
      setBusy(false);
    }
  };

  return (
    <KeyboardAvoidingView style={s.screen} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={s.content} keyboardShouldPersistTaps="handled">
        <Text style={s.eyebrow}>Welcome back</Text>
        <Text style={[s.title, { fontSize: 32 }]}>Enter your account number</Text>
        <Text style={s.subtitle}>The 16-digit number you saved when you joined.</Text>

        <TextInput
          style={[s.field, s.code, { fontSize: 20, letterSpacing: 2 }]}
          value={text}
          onChangeText={(t) => {
            setText(formatWhileTyping(t));
            setError(null);
          }}
          placeholder="0000 0000 0000 0000"
          placeholderTextColor="#4a4c57"
          keyboardType="number-pad"
          inputMode="numeric"
          autoComplete="off"
          autoFocus
          maxLength={19}
          returnKeyType="go"
          onSubmitEditing={logIn}
          accessibilityLabel="Account number"
        />
        {error && <Text style={s.error}>{error}</Text>}

        <Pressable
          style={({ pressed }) => [s.button, (!complete || pressed) && { opacity: complete ? 0.85 : 0.35 }]}
          onPress={logIn}
          disabled={!complete || busy}
          accessibilityRole="button"
        >
          {busy ? <ActivityIndicator color={entry.bg} /> : <Text style={s.buttonText}>Log in</Text>}
        </Pressable>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
