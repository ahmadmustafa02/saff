import { Easing } from 'react-native-reanimated';

/**
 * Saff design tokens (direction G: "Refined native").
 * One neutral ramp, one accent (emerald), one warm signal (flame).
 * Every text colour here passes 4.5:1 on the surface it is used on.
 */
export const colors = {
  bg: '#F1F5EC',
  surface: '#FFFFFF',
  surfaceMuted: '#ECECE9',
  hairline: 'rgba(0,0,0,0.06)',

  text: '#111113',
  textSecondary: '#6B6B70',
  textOnSky: '#4F5257',
  textInverse: '#FFFFFF',
  textInverseSecondary: 'rgba(255,255,255,0.72)',

  accent: '#10A36A',
  accentStrong: '#0B7A4F',
  accentSoft: '#EEF5F1',
  accentTrack: '#BFE9D5',
  ringTrack: '#ECECE9',

  flame: '#F59E0B',
  flameOff: '#D4D4D1',

  /** Cream-and-brass: the chunky Scan button and warm chips. */
  brassFace: '#FBF2DC',
  brassEdge: '#EAD3A0',
  brassLip: '#E3C98E',
  brassInk: '#3A2E14',
  brassText: '#8A6516',
  /** Prayer windows: lit gold when prayed, slate while waiting. */
  windowGold: '#F7C64F',
  windowGoldFrame: '#FFF3D2',
  windowSlate: '#3F4B5E',
  windowMissed: '#C9CED3',

  ink: '#1C1C1F',
  avatarBlue: '#5E86C9',
  avatarSand: '#B9874F',
  avatarGreen: '#3E9C7C',
  avatarPlum: '#9A6FB8',
} as const;

export const space = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
  xxxl: 32,
} as const;

export const radius = {
  sm: 10,
  md: 14,
  lg: 22,
  xl: 24,
  sheet: 32,
  pill: 999,
} as const;

/** Easing + durations (Emil Kowalski / Apple guidance: ease-out for enter, never ease-in for UI). */
export const motion = {
  easeOut: Easing.bezier(0.23, 1, 0.32, 1),
  easeInOut: Easing.bezier(0.77, 0, 0.175, 1),
  drawer: Easing.bezier(0.32, 0.72, 0, 1),
  press: 160,
  fast: 200,
  toastIn: 400,
  toastOut: 220,
  ring: 760,
  stagger: 90,
} as const;

/**
 * CSS box-shadows (RN new architecture renders these natively on Android and iOS),
 * so shadows are soft and layered instead of Android's flat grey `elevation`.
 */
export const shadow = {
  card: '0 1px 2px rgba(17,17,19,0.04), 0 10px 28px rgba(17,17,19,0.06)',
  float: '0 2px 6px rgba(17,17,19,0.06), 0 14px 36px rgba(17,17,19,0.12)',
  /** Filled buttons: flat, with only a hairline lift. A coloured glow reads as a smudge on Android. */
  accent: '0 1px 2px rgba(17,17,19,0.10)',
  sheet: '0 -8px 30px rgba(17,17,19,0.08)',
} as const;

/** Floating chrome sizes, shared so content never hides under the tab bar or the Snap button. */
export const chrome = {
  tabBarHeight: 62,
  ctaHeight: 58,
  gap: 12,
  sideInset: 16,
} as const;
