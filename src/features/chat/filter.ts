/**
 * Basic bad-word filter for chat (required by the app stores alongside block and report).
 * Masks common English and Roman-Urdu abuse before a message is sent. Not exhaustive:
 * reports and blocking remain the real safety net.
 */
const WORDS = [
  // English
  'fuck', 'fucking', 'fucker', 'motherfucker', 'shit', 'bitch', 'bastard', 'asshole', 'dick', 'cunt', 'slut', 'whore', 'nigger', 'nigga', 'faggot', 'retard', 'porn', 'pussy', 'cock', 'sex', 'sexy', 'nude', 'nudes', 'horny', 'boobs',
  // Roman Urdu / Punjabi
  'bhenchod', 'behenchod', 'bhanchod', 'madarchod', 'maderchod', 'chutiya', 'chutia', 'harami', 'haramzada', 'haramzadi', 'kanjar', 'kanjri', 'gandu', 'randi', 'lun', 'lund', 'phudi', 'kutta', 'kutti', 'khotey',
];

const PATTERN = new RegExp(`\\b(${WORDS.join('|')})\\b`, 'gi');

export function cleanMessage(text: string): string {
  return text.replace(PATTERN, (w) => w[0] + '*'.repeat(Math.max(1, w.length - 1)));
}

export function hasBadWords(text: string): boolean {
  PATTERN.lastIndex = 0;
  const found = PATTERN.test(text);
  PATTERN.lastIndex = 0;
  return found;
}
