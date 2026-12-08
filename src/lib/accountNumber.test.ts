import { describe, expect, it } from 'vitest';

import { formatAccountNumber, generateAccountNumber, normalizeAccountNumber } from './accountNumber';

const bytes = (n: number) => crypto.getRandomValues(new Uint8Array(n));

describe('account numbers', () => {
  it('are 16 digits that pass their own check', () => {
    for (let i = 0; i < 200; i++) {
      const n = generateAccountNumber(bytes);
      expect(n).toMatch(/^\d{16}$/);
      expect(normalizeAccountNumber(n)).toBe(n);
    }
  });

  it('are different every time', () => {
    const seen = new Set(Array.from({ length: 500 }, () => generateAccountNumber(bytes)));
    expect(seen.size).toBe(500);
  });

  it('accept spaces and dashes', () => {
    const n = generateAccountNumber(bytes);
    expect(normalizeAccountNumber(formatAccountNumber(n))).toBe(n);
    expect(normalizeAccountNumber(formatAccountNumber(n).replace(/ /g, '-'))).toBe(n);
  });

  it('catch any single wrong digit', () => {
    const n = generateAccountNumber(bytes);
    for (let pos = 0; pos < 16; pos++) {
      const wrong = String((Number(n[pos]) + 1 + Math.floor(Math.random() * 9)) % 10);
      expect(normalizeAccountNumber(n.slice(0, pos) + wrong + n.slice(pos + 1))).toBeNull();
    }
  });

  it('catch swapped neighbouring digits (except 0/9, a known Luhn gap)', () => {
    const n = generateAccountNumber(bytes);
    for (let pos = 0; pos < 15; pos++) {
      const [a, b] = [n[pos], n[pos + 1]];
      if (a === b || (a === '0' && b === '9') || (a === '9' && b === '0')) continue;
      expect(normalizeAccountNumber(n.slice(0, pos) + b + a + n.slice(pos + 2))).toBeNull();
    }
  });

  it('formats in groups of four', () => {
    expect(formatAccountNumber('1234567890123456')).toBe('1234 5678 9012 3456');
  });

  it('rejects wrong lengths and letters', () => {
    expect(normalizeAccountNumber('1234')).toBeNull();
    expect(normalizeAccountNumber('1234 5678 9012 345a')).toBeNull();
  });
});
