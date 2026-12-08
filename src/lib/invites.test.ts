import { describe, expect, it } from 'vitest';

import { formatInviteCode, generateInviteCode, inviteLink, normalizeInviteCode } from './invites';

describe('invite codes', () => {
  it('generates codes that pass their own check', () => {
    for (let i = 0; i < 200; i++) {
      const code = generateInviteCode();
      expect(code).toHaveLength(8);
      expect(normalizeInviteCode(code)).toBe(code);
    }
  });

  it('accepts lowercase, spaces, dashes and full links', () => {
    const code = generateInviteCode();
    expect(normalizeInviteCode(formatInviteCode(code).toLowerCase())).toBe(code);
    expect(normalizeInviteCode(`  ${code.slice(0, 4)} ${code.slice(4)} `)).toBe(code);
    expect(normalizeInviteCode(inviteLink(code))).toBe(code);
  });

  it('catches a single mistyped character', () => {
    const code = generateInviteCode();
    const wrong = code[2] === 'A' ? 'B' : 'A';
    expect(normalizeInviteCode(code.slice(0, 2) + wrong + code.slice(3))).toBeNull();
  });

  it('catches two swapped neighbouring characters', () => {
    let caught = 0;
    let tried = 0;
    for (let i = 0; i < 200; i++) {
      const code = generateInviteCode();
      if (code[3] === code[4]) continue;
      tried++;
      if (normalizeInviteCode(code.slice(0, 3) + code[4] + code[3] + code.slice(5)) === null) caught++;
    }
    expect(caught).toBe(tried);
  });

  it('rejects wrong lengths and characters outside the alphabet', () => {
    expect(normalizeInviteCode('')).toBeNull();
    expect(normalizeInviteCode('ABC')).toBeNull();
    expect(normalizeInviteCode('ABCDEFGI')).toBeNull();
  });

  it('formats as ABCD-EFGH', () => {
    expect(formatInviteCode('ABCDEFGH')).toBe('ABCD-EFGH');
  });
});
