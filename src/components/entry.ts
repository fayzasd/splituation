import { StyleSheet } from 'react-native';

/** Shared look for the entry screens: dark and minimal, to feel like a private club. */
export const entry = {
  bg: '#0e0f13',
  text: '#f5f5f7',
  muted: '#9a9aa3',
  accent: '#7c9cff',
  field: '#1b1d24',
  error: '#ff7a6b',
};

export const entryStyles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: entry.bg },
  content: { flexGrow: 1, padding: 28, justifyContent: 'center', gap: 16 },
  eyebrow: { color: entry.accent, fontSize: 13, fontWeight: '700', letterSpacing: 2, textTransform: 'uppercase' },
  title: { color: entry.text, fontSize: 40, fontWeight: '800', letterSpacing: -1 },
  subtitle: { color: entry.muted, fontSize: 17, lineHeight: 24 },
  field: {
    backgroundColor: entry.field,
    color: entry.text,
    borderRadius: 14,
    paddingHorizontal: 18,
    paddingVertical: 16,
    fontSize: 22,
    fontWeight: '600',
  },
  code: { letterSpacing: 4, textAlign: 'center', fontVariant: ['tabular-nums'] },
  button: { backgroundColor: entry.text, borderRadius: 14, paddingVertical: 16, alignItems: 'center' },
  buttonText: { color: entry.bg, fontSize: 17, fontWeight: '700' },
  error: { color: entry.error, fontSize: 15 },
  footnote: { color: entry.muted, fontSize: 14, textAlign: 'center' },
});
