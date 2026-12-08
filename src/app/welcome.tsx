import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, TextInput, View } from 'react-native';

import { entry, entryStyles as s } from '@/components/entry';
import { formatInviteCode, normalizeInviteCode } from '@/lib/invites';

/** Show what is typed as ABCD-EFGH while keeping only allowed characters. */
function formatWhileTyping(text: string): string {
  const raw = text
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, 8);
  return raw.length > 4 ? `${raw.slice(0, 4)}-${raw.slice(4)}` : raw;
}

export default function Welcome() {
  const params = useLocalSearchParams<{ code?: string }>();
  const fromLink = params.code ? normalizeInviteCode(params.code) : null;
  const [text, setText] = useState(fromLink ? formatInviteCode(fromLink) : '');
  const [error, setError] = useState<string | null>(
    params.code && !fromLink ? 'That invite link looks broken. Ask your friend to send it again.' : null,
  );

  const complete = text.replace('-', '').length === 8;

  const next = () => {
    const code = normalizeInviteCode(text);
    if (!code) {
      setError("That code doesn't look right. Check it with the friend who sent it.");
      return;
    }
    router.push({ pathname: '/join', params: { code } });
  };

  return (
    <KeyboardAvoidingView style={s.screen} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={s.content} keyboardShouldPersistTaps="handled">
        <Text style={s.eyebrow}>{fromLink ? "You're invited" : 'Invite only'}</Text>
        <Text style={s.title}>Splituation</Text>
        <Text style={s.subtitle}>
          Split costs with friends without the awkward maths. Members get in with an invite from someone already inside.
        </Text>

        <View style={{ height: 24 }} />

        <TextInput
          style={[s.field, s.code]}
          value={text}
          onChangeText={(t) => {
            setText(formatWhileTyping(t));
            setError(null);
          }}
          placeholder="XXXX-XXXX"
          placeholderTextColor="#4a4c57"
          autoCapitalize="characters"
          autoCorrect={false}
          autoComplete="off"
          maxLength={9}
          returnKeyType="go"
          onSubmitEditing={next}
          accessibilityLabel="Invite code"
        />
        {error && <Text style={s.error}>{error}</Text>}

        <Pressable
          style={({ pressed }) => [s.button, (!complete || pressed) && { opacity: complete ? 0.85 : 0.35 }]}
          onPress={next}
          disabled={!complete}
          accessibilityRole="button"
        >
          <Text style={s.buttonText}>Enter</Text>
        </Pressable>

        <Text style={s.footnote}>No code yet? Ask a friend who's already in.</Text>
        <Pressable onPress={() => router.push('/login')} accessibilityRole="button" style={{ paddingVertical: 8 }}>
          <Text style={[s.footnote, { color: entry.accent, fontWeight: '600' }]}>
            Already a member? Log in with your account number
          </Text>
        </Pressable>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
