/**
 * A Saff avatar is a small recipe, drawn on the phone. Brothers always wear a topi and sisters
 * always wear a hijab: the style and colour change, but it can't be taken off.
 */

export type AvatarKind = 'brother' | 'sister';
export type FaceShape = 'round' | 'oval' | 'long' | 'square';
export type EyeStyle = 'round' | 'almond' | 'happy' | 'calm';
export type BrowStyle = 'soft' | 'straight' | 'bold';
export type MouthStyle = 'smile' | 'grin' | 'calm';
export type TopiStyle = 'kufi' | 'crochet' | 'sindhi';
export type HijabStyle = 'classic' | 'wrap' | 'pinned';
export type BeardLength = 'none' | 'short' | 'medium' | 'long';
export type BeardStyle = 'full' | 'sunnah' | 'goatee';
export type GlassesStyle = 'none' | 'round' | 'square' | 'wide';

export type AvatarConfig = {
  v: 1;
  kind: AvatarKind;
  skin: number;
  face: FaceShape;
  eyes: EyeStyle;
  brows: BrowStyle;
  mouth: MouthStyle;
  blush: boolean;
  /** Brows, sideburns and beard. */
  hair: number;
  topi: TopiStyle;
  topiColor: number;
  hijab: HijabStyle;
  hijabColor: number;
  beard: BeardLength;
  beardStyle: BeardStyle;
  glasses: GlassesStyle;
  glassesColor: number;
  outfit: number;
  bg: number;
};

export const SKIN = ['#F7DCC8', '#EDC4A2', '#DDA77F', '#C3875F', '#9C6646', '#6F4731'];
export const HAIR = ['#1F1B1A', '#3B2A22', '#6B4A33', '#8E4A2A', '#9C9893', '#E4DFD6'];
export const HAIR_NAMES = ['Black', 'Dark brown', 'Brown', 'Henna', 'Grey', 'White'];
export const TOPI_COLORS = ['#F4F1EA', '#E9DFC9', '#26262A', '#1F7A55', '#24365F', '#7A2734', '#8C8F94'];
export const HIJAB_COLORS = ['#26262A', '#24365F', '#C98B91', '#8FA98A', '#D9C4A5', '#F1EEE8', '#7A2734', '#A99BC7'];
export const GLASSES_COLORS = ['#1E1E22', '#B8893B', '#7A4A2B', '#9AA3AE'];
export const OUTFIT_COLORS = ['#F4F1EA', '#E6DCC8', '#BFD6E8', '#B9CDB4', '#2E3D5C', '#3A3A3F', '#7A2F3A'];
export const BG_COLORS = ['#DCEBE3', '#DCE6F7', '#F3E4CF', '#EADFF3', '#F6DEDB', '#DDEFF0', '#ECEBE6'];

export const OPTIONS = {
  face: ['round', 'oval', 'long', 'square'] as FaceShape[],
  eyes: ['round', 'almond', 'happy', 'calm'] as EyeStyle[],
  brows: ['soft', 'straight', 'bold'] as BrowStyle[],
  mouth: ['smile', 'grin', 'calm'] as MouthStyle[],
  topi: ['kufi', 'crochet', 'sindhi'] as TopiStyle[],
  hijab: ['classic', 'wrap', 'pinned'] as HijabStyle[],
  beard: ['none', 'short', 'medium', 'long'] as BeardLength[],
  beardStyle: ['full', 'sunnah', 'goatee'] as BeardStyle[],
  glasses: ['none', 'round', 'square', 'wide'] as GlassesStyle[],
};

export const LABEL: Record<string, string> = {
  round: 'Round',
  oval: 'Oval',
  long: 'Long',
  square: 'Square',
  almond: 'Almond',
  happy: 'Happy',
  calm: 'Calm',
  soft: 'Soft',
  straight: 'Straight',
  bold: 'Bold',
  smile: 'Smile',
  grin: 'Grin',
  kufi: 'Kufi',
  crochet: 'Crochet',
  sindhi: 'Sindhi',
  classic: 'Classic',
  wrap: 'Wrap',
  pinned: 'Pinned',
  none: 'None',
  short: 'Short',
  medium: 'Medium',
  full: 'Full',
  sunnah: 'Sunnah',
  goatee: 'Goatee',
  wide: 'Wide',
};

export function defaultAvatar(kind: AvatarKind): AvatarConfig {
  return {
    v: 1,
    kind,
    skin: 1,
    face: 'oval',
    eyes: 'round',
    brows: 'soft',
    mouth: 'smile',
    blush: kind === 'sister',
    hair: 1,
    topi: 'kufi',
    topiColor: 0,
    hijab: 'classic',
    hijabColor: 1,
    beard: kind === 'brother' ? 'medium' : 'none',
    beardStyle: 'full',
    glasses: 'none',
    glassesColor: 0,
    outfit: 0,
    bg: 0,
  };
}

const pick = <T>(list: readonly T[]) => list[Math.floor(Math.random() * list.length)];
const idx = (list: readonly unknown[]) => Math.floor(Math.random() * list.length);

/** A fresh, tasteful random look (keeps the kind). */
export function shuffleAvatar(kind: AvatarKind): AvatarConfig {
  return {
    v: 1,
    kind,
    skin: idx(SKIN),
    face: pick(OPTIONS.face),
    eyes: pick(OPTIONS.eyes),
    brows: pick(OPTIONS.brows),
    mouth: pick(OPTIONS.mouth),
    blush: Math.random() < (kind === 'sister' ? 0.6 : 0.2),
    hair: Math.random() < 0.8 ? idx(HAIR.slice(0, 4)) : idx(HAIR),
    topi: pick(OPTIONS.topi),
    topiColor: idx(TOPI_COLORS),
    hijab: pick(OPTIONS.hijab),
    hijabColor: idx(HIJAB_COLORS),
    beard: kind === 'brother' ? pick(['short', 'medium', 'medium', 'long', 'none'] as BeardLength[]) : 'none',
    beardStyle: pick(['full', 'full', 'sunnah', 'goatee'] as BeardStyle[]),
    glasses: Math.random() < 0.3 ? pick(['round', 'square', 'wide'] as GlassesStyle[]) : 'none',
    glassesColor: idx(GLASSES_COLORS),
    outfit: idx(OUTFIT_COLORS),
    bg: idx(BG_COLORS),
  };
}

/** Accepts whatever came from the server and returns a safe recipe (or null). */
export function readAvatar(raw: unknown): AvatarConfig | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  const kind: AvatarKind = r.kind === 'sister' ? 'sister' : 'brother';
  const d = defaultAvatar(kind);
  const one = <T>(v: unknown, list: readonly T[], fallback: T) => (list.includes(v as T) ? (v as T) : fallback);
  const num = (v: unknown, list: readonly unknown[], fallback: number) =>
    typeof v === 'number' && Number.isInteger(v) && v >= 0 && v < list.length ? v : fallback;
  return {
    v: 1,
    kind,
    skin: num(r.skin, SKIN, d.skin),
    face: one(r.face, OPTIONS.face, d.face),
    eyes: one(r.eyes, OPTIONS.eyes, d.eyes),
    brows: one(r.brows, OPTIONS.brows, d.brows),
    mouth: one(r.mouth, OPTIONS.mouth, d.mouth),
    blush: r.blush === true,
    hair: num(r.hair, HAIR, d.hair),
    topi: one(r.topi, OPTIONS.topi, d.topi),
    topiColor: num(r.topiColor, TOPI_COLORS, d.topiColor),
    hijab: one(r.hijab, OPTIONS.hijab, d.hijab),
    hijabColor: num(r.hijabColor, HIJAB_COLORS, d.hijabColor),
    beard: kind === 'brother' ? one(r.beard, OPTIONS.beard, d.beard) : 'none',
    beardStyle: one(r.beardStyle, OPTIONS.beardStyle, d.beardStyle),
    glasses: one(r.glasses, OPTIONS.glasses, d.glasses),
    glassesColor: num(r.glassesColor, GLASSES_COLORS, d.glassesColor),
    outfit: num(r.outfit, OUTFIT_COLORS, d.outfit),
    bg: num(r.bg, BG_COLORS, d.bg),
  };
}
