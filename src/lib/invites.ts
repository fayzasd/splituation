/**
 * Invite codes. Splituation is invite-only: you get in with a friend's code,
 * and every member gets a few codes to hand out.
 *
 * A code is 8 characters, shown as ABCD-EFGH. The last character is a check
 * character, so a typo is caught on the phone before anything is sent anywhere.
 * The alphabet leaves out 0/O, 1/I/L so codes are easy to read out loud.
 */
export const INVITE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
export const INVITE_CODE_LENGTH = 8;
export const INVITES_PER_MEMBER = 3;
export const INVITE_LINK_PREFIX = 'splituation://invite/';

function checkChar(body: string): string {
  let sum = 0;
  for (let i = 0; i < body.length; i++) sum += INVITE_ALPHABET.indexOf(body[i]) * (i + 1);
  return INVITE_ALPHABET[sum % INVITE_ALPHABET.length];
}

/** Make a new code. `random` returns a number in [0, 1); pass a secure source in production. */
export function generateInviteCode(random: () => number = Math.random): string {
  let body = '';
  for (let i = 0; i < INVITE_CODE_LENGTH - 1; i++) {
    body += INVITE_ALPHABET[Math.floor(random() * INVITE_ALPHABET.length)];
  }
  return body + checkChar(body);
}

/**
 * Accept whatever someone pasted or typed: "abcd-efgh", " ABCD EFGH ",
 * or a whole invite link. Returns the bare 8-character code, or null.
 * A typed zero is read as the letter O, since codes never contain 0.
 */
export function normalizeInviteCode(input: string): string | null {
  let text = input.trim();
  const linkAt = text.toLowerCase().lastIndexOf('/invite/');
  if (linkAt >= 0) text = text.slice(linkAt + '/invite/'.length);
  const code = text.toUpperCase().replace(/[\s-]/g, '').replace(/0/g, 'O');
  if (code.length !== INVITE_CODE_LENGTH) return null;
  for (const ch of code) if (!INVITE_ALPHABET.includes(ch)) return null;
  return checkChar(code.slice(0, -1)) === code.slice(-1) ? code : null;
}

/** ABCDEFGH -> ABCD-EFGH */
export function formatInviteCode(code: string): string {
  return `${code.slice(0, 4)}-${code.slice(4)}`;
}

/** A link that opens the invite: on the website when `base` is given (https://...), else in the app. */
export function inviteLink(code: string, base?: string): string {
  return base ? `${base.replace(/\/$/, '')}/invite/${code}` : INVITE_LINK_PREFIX + code;
}

export function inviteMessage(code: string, fromName: string, base?: string): string {
  return (
    `${fromName} invited you to Splituation, the invite-only way to split costs with friends.\n\n` +
    `Your code: ${formatInviteCode(code)}\n${inviteLink(code, base)}`
  );
}
