/** Splituation's look: white, bold type, chunky rounded cards, one warm accent. */
export const theme = {
  accent: '#FF6A2B',
  accentDark: '#E4551A',
  accentSoft: '#FFF1EA',
  ink: '#1B1E28',
  sub: '#6B6E7B',
  faint: '#9A9CA6',
  line: '#ECECEF',
  bg: '#FFFFFF',
  surface: '#F5F6F8',
  green: '#1BA672',
  greenSoft: '#E8F7F0',
  red: '#E23744',
  redSoft: '#FDECEE',
  amber: '#B7791F',
  amberSoft: '#FFF6E5',
  radius: 18,
};

const AVATAR_COLORS = ['#FF6A2B', '#5B6CF0', '#1BA672', '#E23744', '#9B51E0', '#0EA5E9', '#D97706', '#DB2777'];

/** A stable colour for a name, so each person keeps theirs everywhere. */
export function colorFor(key: string): string {
  let h = 0;
  for (const ch of key) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return AVATAR_COLORS[h % AVATAR_COLORS.length];
}

const KEYWORDS: [RegExp, string][] = [
  [/dinner|lunch|breakfast|brunch|restaurant|food|pizza|burger|shawarma|biryani|sushi/i, '🍽️'],
  [/coffee|cafe|karak|tea/i, '☕'],
  [/grocer|supermarket|carrefour|lulu|milk/i, '🛒'],
  [/kayak|hike|beach|desert|safari|museum|tour/i, '🏞️'],
  [/taxi|uber|careem|\bcab\b|\bbus\b|metro|train/i, '🚕'],
  [/fuel|petrol|gas station|adnoc|enoc/i, '⛽'],
  [/flight|plane|airport|ticket/i, '✈️'],
  [/hotel|cabin|airbnb|\bstay\b|resort|\broom\b/i, '🏨'],
  [/\brent\b|\bflat\b|apartment|house/i, '🏠'],
  [/internet|wifi|du |etisalat|phone|mobile/i, '📶'],
  [/electric|water|dewa|bill/i, '💡'],
  [/netflix|spotify|subscription|disney|shahid/i, '📺'],
  [/movie|cinema|concert|game|show/i, '🎟️'],
  [/drink|bar|beer|wine/i, '🥤'],
  [/gift|birthday|cake/i, '🎁'],
  [/loan|lent|borrow/i, '🤝'],
];

/** A friendly emoji for an expense or group, guessed from its name. */
export function emojiFor(text: string, fallback = '🧾'): string {
  for (const [re, emoji] of KEYWORDS) if (re.test(text)) return emoji;
  return fallback;
}

export function groupEmoji(name: string): string {
  if (/trip|weekend|holiday|vacation|travel|istanbul|hatta|goa|paris|london/i.test(name)) return '🧳';
  if (/flat|home|house|apartment|room/i.test(name)) return '🏠';
  if (/office|work|team/i.test(name)) return '💼';
  return emojiFor(name, '👥');
}
