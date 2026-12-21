import type { TextStyle } from 'react-native';

/**
 * Design tokens, taken from the Splituation design (Tailwind config).
 * Light theme. Dark tokens live in `dark` for later.
 */
export const theme = {
  // Brand
  accent: '#FF6A2B', // tangerine: primary buttons, dots, highlights
  accentSoft: '#FFF1EA', // tangerine-soft
  accentDark: '#A83900', // light-primary: icons and text on tangerine-soft
  secondary: '#3658B7',
  secondarySoft: '#DBE1FF',
  onSecondarySoft: '#002979',

  // Neutrals
  bg: '#F5F6F8', // light-surface / background
  card: '#FFFFFF', // surface-container-lowest
  surface: '#F8F9FA', // surface-container-low
  surfaceHigh: '#ECECEF', // surface-container
  ink: '#1B1E28', // on-surface
  sub: '#6B6E7B', // on-surface-variant
  faint: '#9A9CA6', // outline
  line: '#ECECEF', // outline-variant

  // Status
  green: '#1BA672',
  greenSoft: '#E7F7F1',
  red: '#E23744',
  redSoft: '#FDECEE',
  amber: '#B7791F',
  amberSoft: '#FFF6E5',

  // Entry (private-club screens)
  entryBg: '#0E0F13',
  entrySurface: '#171920',
  entryText: '#F5F5F7',
  entryAccent: '#7C9CFF',

  radius: { sm: 8, base: 14, md: 16, lg: 20, xl: 22, full: 9999 },
  space: { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, section: 28, page: 16 },
};

export const dark = {
  bg: '#0E0F13',
  card: '#14161C',
  surface: '#181B23',
  surfaceHigh: '#1E212B',
  ink: '#F5F5F7',
  sub: '#A8AAB8',
  faint: '#747683',
  line: '#2D303B',
  accentDark: '#FFB59A',
  accentSoft: '#3B231A',
};

/** Font family names, as loaded in the root layout. */
export const fonts = {
  display: 'AfacadFlux_800ExtraBold',
  headline: 'AfacadFlux_700Bold',
  regular: 'InstrumentSans_400Regular',
  medium: 'InstrumentSans_500Medium',
  semibold: 'InstrumentSans_600SemiBold',
  bold: 'InstrumentSans_700Bold',
  mono: 'SourceCodePro_600SemiBold',
};

/** Type scale. Custom fonts carry their weight in the family, so no fontWeight here. */
export const type = {
  displayLg: { fontFamily: fonts.display, fontSize: 40, lineHeight: 44, letterSpacing: -0.5 },
  displayLgMobile: { fontFamily: fonts.display, fontSize: 32, lineHeight: 36, letterSpacing: -0.5 },
  headlineLg: { fontFamily: fonts.display, fontSize: 28, lineHeight: 32, letterSpacing: -0.3 },
  headlineMd: { fontFamily: fonts.headline, fontSize: 22, lineHeight: 28, letterSpacing: -0.2 },
  titleLg: { fontFamily: fonts.bold, fontSize: 18, lineHeight: 24, letterSpacing: -0.1 },
  titleMd: { fontFamily: fonts.semibold, fontSize: 16, lineHeight: 22 },
  bodyMd: { fontFamily: fonts.regular, fontSize: 15, lineHeight: 22 },
  bodySm: { fontFamily: fonts.medium, fontSize: 13, lineHeight: 18 },
  labelLg: { fontFamily: fonts.bold, fontSize: 15, lineHeight: 20 },
  labelMd: { fontFamily: fonts.semibold, fontSize: 13, lineHeight: 18, letterSpacing: 0.1 },
  labelSm: { fontFamily: fonts.semibold, fontSize: 12, lineHeight: 16, letterSpacing: 0.2 },
  monoMd: { fontFamily: fonts.mono, fontSize: 15, lineHeight: 20, letterSpacing: 0.5 },
} satisfies Record<string, TextStyle>;

/** Money and counts line up in columns. */
export const tabular: TextStyle = { fontVariant: ['tabular-nums'] };

/** Soft avatar colour pairs from the design: [background, text]. */
const AVATAR_TONES: [string, string][] = [
  [theme.accentSoft, theme.accentDark],
  [theme.secondarySoft, theme.onSecondarySoft],
  [theme.greenSoft, theme.ink],
  [theme.surfaceHigh, theme.ink],
  [theme.amberSoft, '#5C3B00'],
];

/** A stable colour pair for a name, so each person keeps theirs everywhere. */
export function avatarTone(key: string): [string, string] {
  let h = 0;
  for (const ch of key) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return AVATAR_TONES[h % AVATAR_TONES.length];
}

/** Two-letter initials: "Sara" -> "SA", "Omar Ali" -> "OA". */
export function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

/** Material icon names used across the app. */
export type IconName =
  | 'landscape'
  | 'home'
  | 'ramen-dining'
  | 'restaurant'
  | 'local-cafe'
  | 'shopping-cart'
  | 'local-taxi'
  | 'local-gas-station'
  | 'flight'
  | 'hotel'
  | 'wifi'
  | 'lightbulb'
  | 'tv'
  | 'local-activity'
  | 'kayaking'
  | 'sports-bar'
  | 'card-giftcard'
  | 'handshake'
  | 'receipt-long'
  | 'groups'
  | 'work'
  | 'luggage';

const KEYWORDS: [RegExp, IconName][] = [
  [/sushi|ramen|noodle|pho/i, 'ramen-dining'],
  [/dinner|lunch|breakfast|brunch|restaurant|food|pizza|burger|shawarma|biryani/i, 'restaurant'],
  [/coffee|cafe|karak|tea/i, 'local-cafe'],
  [/grocer|supermarket|carrefour|lulu|milk/i, 'shopping-cart'],
  [/kayak|paddle/i, 'kayaking'],
  [/hike|beach|desert|safari|museum|tour|mountain|hatta|camp/i, 'landscape'],
  [/taxi|uber|careem|\bcab\b|\bbus\b|metro|train/i, 'local-taxi'],
  [/fuel|petrol|gas station|adnoc|enoc/i, 'local-gas-station'],
  [/flight|plane|airport/i, 'flight'],
  [/hotel|cabin|airbnb|\bstay\b|resort|\broom\b/i, 'hotel'],
  [/\brent\b|\bflat\b|apartment|house|home/i, 'home'],
  [/internet|wifi|\bdu\b|etisalat|phone|mobile/i, 'wifi'],
  [/electric|water|dewa|bill/i, 'lightbulb'],
  [/netflix|spotify|subscription|disney|shahid/i, 'tv'],
  [/movie|cinema|concert|game|show|ticket/i, 'local-activity'],
  [/drink|bar|beer|wine/i, 'sports-bar'],
  [/gift|birthday|cake/i, 'card-giftcard'],
  [/loan|lent|borrow/i, 'handshake'],
];

/** An icon for an expense, guessed from its description. */
export function iconFor(text: string, fallback: IconName = 'receipt-long'): IconName {
  for (const [re, icon] of KEYWORDS) if (re.test(text)) return icon;
  return fallback;
}

export function groupIcon(name: string): IconName {
  if (/trip|weekend|holiday|vacation|travel|istanbul|hatta|goa|paris|london/i.test(name)) return 'landscape';
  if (/office|work|team/i.test(name)) return 'work';
  return iconFor(name, 'groups');
}
