import { Platform } from 'react-native';

/**
 * Where the server is. The web app talks to its own origin. Phone builds need EXPO_PUBLIC_API_URL
 * (the deployed site, e.g. https://splituation.vercel.app).
 */
export function apiBase(): string {
  const env = process.env.EXPO_PUBLIC_API_URL;
  if (env) return env.replace(/\/$/, '');
  if (Platform.OS === 'web' && typeof window !== 'undefined') return window.location.origin;
  return '';
}

/** The address friends open, for group links. */
export const appUrl = apiBase;
