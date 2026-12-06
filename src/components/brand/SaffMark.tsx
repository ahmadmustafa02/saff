import Svg, { Path } from 'react-native-svg';

/**
 * The Saff mark: three arches shoulder to shoulder, like a row (saff) at prayer.
 * You in the middle, your friends beside you. Drawn in a 100×100 box.
 */
export const MARK = {
  left: 'M12 88 V60 C12 49 17 43 24 38 C31 43 36 49 36 60 V88 Z',
  center: 'M38 88 V50 C38 36 43 28 50 21 C57 28 62 36 62 50 V88 Z',
  right: 'M64 88 V60 C64 49 69 43 76 38 C83 43 88 49 88 60 V88 Z',
  /** opacity of the side arches */
  sideOpacity: 0.55,
} as const;

export function SaffMark({ size = 24, color = '#0B7A4F', sideOpacity = MARK.sideOpacity }: { size?: number; color?: string; sideOpacity?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 100 100" aria-hidden>
      <Path d={MARK.left} fill={color} opacity={sideOpacity} />
      <Path d={MARK.center} fill={color} />
      <Path d={MARK.right} fill={color} opacity={sideOpacity} />
    </Svg>
  );
}
