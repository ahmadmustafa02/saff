import { StyleSheet, Text as RNText, type TextProps as RNTextProps } from 'react-native';

import { colors } from '@/theme/tokens';
import { fontFamily, type FontWeight } from '@/theme/fonts';

/**
 * Type scale modelled on iOS text styles. Tracking is size-specific:
 * tight on large display text, near zero on body, slightly open on small text.
 */
const variants = {
  hero: { fontSize: 60, lineHeight: 62, letterSpacing: -2.2, weight: '600' },
  display: { fontSize: 38, lineHeight: 44, letterSpacing: -1.1, weight: '600' },
  largeTitle: { fontSize: 34, lineHeight: 40, letterSpacing: -0.75, weight: '600' },
  title: { fontSize: 28, lineHeight: 34, letterSpacing: -0.55, weight: '600' },
  title2: { fontSize: 22, lineHeight: 28, letterSpacing: -0.35, weight: '600' },
  headline: { fontSize: 17, lineHeight: 22, letterSpacing: -0.2, weight: '600' },
  body: { fontSize: 17, lineHeight: 22, letterSpacing: -0.2, weight: '400' },
  callout: { fontSize: 16, lineHeight: 21, letterSpacing: -0.15, weight: '400' },
  subhead: { fontSize: 15, lineHeight: 20, letterSpacing: -0.1, weight: '400' },
  footnote: { fontSize: 13, lineHeight: 18, letterSpacing: 0, weight: '400' },
  caption: { fontSize: 12, lineHeight: 16, letterSpacing: 0.1, weight: '400' },
} as const satisfies Record<string, { fontSize: number; lineHeight: number; letterSpacing: number; weight: FontWeight }>;

export type TextVariant = keyof typeof variants;

export type TextProps = RNTextProps & {
  variant?: TextVariant;
  weight?: FontWeight;
  color?: string;
  /** Tabular figures so counters and clocks don't jiggle. */
  tabular?: boolean;
  align?: 'left' | 'center' | 'right';
};

export function Text({
  variant = 'body',
  weight,
  color = colors.text,
  tabular = false,
  align,
  style,
  ...rest
}: TextProps) {
  const v = variants[variant];
  return (
    <RNText
      {...rest}
      style={[
        styles.base,
        {
          fontSize: v.fontSize,
          lineHeight: v.lineHeight,
          letterSpacing: v.letterSpacing,
          fontFamily: fontFamily[weight ?? v.weight],
          color,
        },
        tabular && styles.tabular,
        align && { textAlign: align },
        style,
      ]}
    />
  );
}

const styles = StyleSheet.create({
  base: { includeFontPadding: false },
  tabular: { fontVariant: ['tabular-nums'] },
});
