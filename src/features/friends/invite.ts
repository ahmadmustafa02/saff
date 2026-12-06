import { kv } from '@/features/settings/storage';

/**
 * Invites: every account has a 6-character code. It travels as a QR code (scanned in Saff),
 * as a saff://invite/CODE link, or typed by hand.
 */
const CODE = /^[A-HJ-NP-Z2-9]{6}$/;
const PENDING_KEY = 'saff.pendingInvite';

export function inviteUrl(code: string) {
  return `saff://invite/${code}`;
}

export function inviteMessage(username: string | null | undefined, code: string) {
  const who = username ? `@${username}` : 'me';
  return `Pray with me on Saff, so we keep our five prayers together. Add ${who} in the app, or use my code ${code}.`;
}

/** Accepts a scanned QR payload, a link or a typed code; returns the code or null. */
export function parseInvite(input: string): string | null {
  const text = input.trim();
  const fromLink = text.match(/invite\/([A-Za-z0-9]{6})/);
  const candidate = (fromLink ? fromLink[1] : text).toUpperCase();
  return CODE.test(candidate) ? candidate : null;
}

/** Someone opened an invite before they had an account: remember it until they're in. */
export const pendingInvite = {
  get: () => kv.get(PENDING_KEY),
  set: (code: string) => kv.set(PENDING_KEY, code),
  clear: () => kv.remove(PENDING_KEY),
};
