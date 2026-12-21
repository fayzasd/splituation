import type { Cents } from './types';

/**
 * Money is always an integer count of a currency's smallest unit ("minor units"):
 * cents for USD/AED, fils for KWD (3 decimals), whole yen for JPY (0 decimals).
 *
 * Decimal places follow ISO 4217. Listed here rather than read from Intl so the
 * result is the same on every phone and in tests.
 */
const ZERO_DECIMALS = new Set([
  'BIF',
  'CLP',
  'DJF',
  'GNF',
  'ISK',
  'JPY',
  'KMF',
  'KRW',
  'PYG',
  'RWF',
  'UGX',
  'VND',
  'VUV',
  'XAF',
  'XOF',
  'XPF',
]);
const THREE_DECIMALS = new Set(['BHD', 'IQD', 'JOD', 'KWD', 'LYD', 'OMR', 'TND']);

export function minorDigits(currency: string): number {
  const code = currency.toUpperCase();
  if (ZERO_DECIMALS.has(code)) return 0;
  if (THREE_DECIMALS.has(code)) return 3;
  return 2;
}

/**
 * Read what someone typed ("12", "12.5", "1,250.75") as minor units of `currency`.
 * Returns null for anything else, including more decimals than the currency has.
 */
export function parseMoney(input: string, currency = 'USD'): Cents | null {
  const digits = minorDigits(currency);
  const cleaned = input.replace(/[,\s]/g, '');
  const pattern = digits === 0 ? /^\d+$/ : new RegExp(`^(\\d+(\\.\\d{0,${digits}})?|\\.\\d{1,${digits}})$`);
  if (!pattern.test(cleaned)) return null;
  const [whole, frac = ''] = cleaned.split('.');
  const minor = Number(whole || '0') * 10 ** digits + Number(frac.padEnd(digits, '0') || '0');
  return Number.isSafeInteger(minor) ? minor : null;
}

/** Minor units -> plain decimal text, e.g. 1250 USD -> "12.50", 1250 KWD -> "1.250". */
export function toDecimalString(minor: Cents, currency: string): string {
  const digits = minorDigits(currency);
  const sign = minor < 0 ? '-' : '';
  const abs = Math.abs(minor);
  if (digits === 0) return sign + String(abs);
  const s = String(abs).padStart(digits + 1, '0');
  return `${sign}${s.slice(0, -digits)}.${s.slice(-digits)}`;
}

export function formatMoney(minor: Cents, currency = 'USD'): string {
  const digits = minorDigits(currency);
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency,
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  }).format(minor / 10 ** digits);
}

/**
 * Convert an amount between currencies. `rate` is how many units of `to` one unit
 * of `from` is worth (e.g. EUR -> AED 4.02). Rounds half away from zero.
 */
export function convert(minor: Cents, from: string, to: string, rate: number): Cents {
  if (from.toUpperCase() === to.toUpperCase()) return minor;
  if (!(rate > 0) || !Number.isFinite(rate)) throw new Error(`Invalid exchange rate ${rate}`);
  const value = (minor / 10 ** minorDigits(from)) * rate * 10 ** minorDigits(to);
  // Nudge by a tiny epsilon so values like 160.8 * 100 = 16079.999... round as people expect.
  return Math.sign(value) * Math.round(Math.abs(value) + 1e-9);
}
