/**
 * Account numbers: the only thing you need to log in on another phone.
 * No username, no password, no email.
 *
 * 16 digits, shown as 1234 5678 9012 3456. The first 15 come from a secure
 * random source (about 50 bits, so they can't be guessed when the server
 * limits attempts); the last is a Luhn check digit, so a mistyped or swapped
 * digit is caught on the phone before anything is sent.
 */
export const ACCOUNT_NUMBER_LENGTH = 16;

/** Luhn check digit for a string of digits. */
function luhnCheckDigit(digits: string): string {
  let sum = 0;
  // Walk from the right; the digit next to the check digit is doubled.
  for (let i = 0; i < digits.length; i++) {
    let d = Number(digits[digits.length - 1 - i]);
    if (i % 2 === 0) {
      d *= 2;
      if (d > 9) d -= 9;
    }
    sum += d;
  }
  return String((10 - (sum % 10)) % 10);
}

/**
 * Make a new account number. `randomBytes(n)` must be a cryptographically secure
 * source (expo-crypto on phones). Bytes of 250 and above are skipped so every
 * digit is equally likely.
 */
export function generateAccountNumber(randomBytes: (count: number) => Uint8Array): string {
  let body = '';
  while (body.length < ACCOUNT_NUMBER_LENGTH - 1) {
    for (const b of randomBytes(32)) {
      if (b < 250 && body.length < ACCOUNT_NUMBER_LENGTH - 1) body += String(b % 10);
    }
  }
  return body + luhnCheckDigit(body);
}

/** Accept "1234 5678 9012 3456", "1234-5678-...", or bare digits. Returns 16 digits or null. */
export function normalizeAccountNumber(input: string): string | null {
  const digits = input.replace(/[\s-]/g, '');
  if (!/^\d{16}$/.test(digits)) return null;
  return luhnCheckDigit(digits.slice(0, -1)) === digits.slice(-1) ? digits : null;
}

/** 1234567890123456 -> 1234 5678 9012 3456 */
export function formatAccountNumber(digits: string): string {
  return digits.replace(/(\d{4})(?=\d)/g, '$1 ');
}
