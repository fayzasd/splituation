import { generateInviteCode, INVITES_PER_MEMBER, normalizeInviteCode } from '../lib/invites';

export type RedeemResult =
  | { ok: true; code: string; invitedBy?: string }
  | { ok: false; reason: 'malformed' | 'unknown' | 'used' | 'offline' };

/**
 * Where invite codes are checked and issued. The app only talks to this interface,
 * so the local stand-in below can be swapped for the Supabase one without touching screens.
 */
export interface InviteService {
  /** Check a code someone typed or opened from a link, and claim it for this person. */
  redeem(input: string, name: string): Promise<RedeemResult>;
  /** The codes a new member gets to hand out. */
  issueInvites(memberId: string): Promise<string[]>;
}

/**
 * Local stand-in until the backend exists. With no shared database it cannot know
 * whether a code was really issued or already used, so it accepts any code that
 * passes the built-in check character. The Supabase version will look the code up,
 * mark it used, and return who sent it.
 */
export function createLocalInviteService(random: () => number = Math.random): InviteService {
  return {
    async redeem(input) {
      const code = normalizeInviteCode(input);
      return code ? { ok: true, code } : { ok: false, reason: 'malformed' };
    },
    async issueInvites() {
      return Array.from({ length: INVITES_PER_MEMBER }, () => generateInviteCode(random));
    },
  };
}

export function redeemErrorMessage(reason: Extract<RedeemResult, { ok: false }>['reason']): string {
  switch (reason) {
    case 'malformed':
      return "That code doesn't look right. Check it with the friend who sent it.";
    case 'unknown':
      return "We couldn't find that invite. Ask your friend to send it again.";
    case 'used':
      return 'Someone has already used this invite. Ask your friend for another one.';
    case 'offline':
      return "Couldn't check your invite. Check your connection and try again.";
  }
}
