/** Soft pastel avatar colours, picked deterministically from the user id. */
const PALETTE = [
  { bg: '#DCE6F7', fg: '#2F5AA8' },
  { bg: '#F3E4CF', fg: '#8A5A22' },
  { bg: '#D6EEE4', fg: '#226B52' },
  { bg: '#EADFF3', fg: '#6B3F8F' },
  { bg: '#F6DEDB', fg: '#9A3B33' },
  { bg: '#DDEFF0', fg: '#1F6B70' },
];

export function avatarColors(id: string) {
  let h = 0;
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) >>> 0;
  return PALETTE[h % PALETTE.length];
}

export function initialOf(name: string | null | undefined, fallback = '?') {
  return (name?.trim()[0] ?? fallback).toUpperCase();
}
