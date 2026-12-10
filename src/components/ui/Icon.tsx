import Svg, { Circle, Path } from 'react-native-svg';

export type IconName =
  'today' | 'gardens' | 'chat' | 'you' | 'camera' | 'check' | 'close' | 'flame' | 'leaf' | 'moon' | 'pin' | 'chevron' | 'bell' | 'addPerson' | 'logout';

type Props = {
  name: IconName;
  size?: number;
  color: string;
  strokeWidth?: number;
  /** Fill for solid glyphs (flame, today dot). */
  fill?: string;
};

/** One line-icon set, one stroke weight, colour always from the text role. */
export function Icon({ name, size = 22, color, strokeWidth = 1.8, fill }: Props) {
  const common = {
    stroke: color,
    strokeWidth,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
    fill: 'none',
  };
  return (
    <Svg pointerEvents="none" width={size} height={size} viewBox="0 0 24 24">
      {name === 'today' && (
        <>
          <Circle cx={12} cy={12} r={8.5} {...common} />
          <Circle cx={12} cy={12} r={3.5} fill={fill ?? color} />
        </>
      )}
      {name === 'gardens' && (
        <>
          <Path d="M5 19c0-8 6-14 14-14 0 8-6 14-14 14z" {...common} />
          <Path d="M5 19l7-7" {...common} />
        </>
      )}
      {name === 'chat' && <Path d="M5 6h14a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1h-8l-4 3v-3H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1z" {...common} />}
      {name === 'you' && (
        <>
          <Circle cx={12} cy={8.5} r={3.5} {...common} />
          <Path d="M5 20c1-3.5 3.8-5.5 7-5.5s6 2 7 5.5" {...common} />
        </>
      )}
      {name === 'camera' && (
        <>
          <Path d="M4 8h3l2-2.5h6L17 8h3a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1z" {...common} />
          <Circle cx={12} cy={13} r={3.5} {...common} />
        </>
      )}
      {name === 'check' && <Path d="M5 12.5l4.5 4.5L19 7.5" {...common} />}
      {name === 'moon' && <Path d="M19.5 14.5A8 8 0 1 1 9.5 4.5a6.5 6.5 0 0 0 10 10z" {...common} />}
      {name === 'pin' && (
        <>
          <Path d="M12 21s-6.5-5.6-6.5-11a6.5 6.5 0 0 1 13 0c0 5.4-6.5 11-6.5 11z" {...common} />
          <Circle cx={12} cy={10} r={2.4} {...common} />
        </>
      )}
      {name === 'chevron' && <Path d="M9 5l7 7-7 7" {...common} />}
      {name === 'bell' && (
        <>
          <Path d="M6 16v-5a6 6 0 0 1 12 0v5l1.5 2h-15L6 16z" {...common} />
          <Path d="M10 20.5a2 2 0 0 0 4 0" {...common} />
        </>
      )}
      {name === 'addPerson' && (
        <>
          <Circle cx={10} cy={8.5} r={3.5} {...common} fill={fill ?? 'none'} />
          <Path d="M3.5 20c1-3.5 3.6-5.5 6.5-5.5 1.6 0 3 .5 4.2 1.5" {...common} fill={fill ?? 'none'} />
          <Path d="M18.5 13v6M15.5 16h6" {...common} />
        </>
      )}
      {name === 'logout' && (
        <>
          <Path d="M14 5H7a2 2 0 0 0-2 2v10a2 2 0 0 0 2 2h7" {...common} />
          <Path d="M17 8.5l3.5 3.5-3.5 3.5M20.5 12H10" {...common} />
        </>
      )}
      {name === 'close' && <Path d="M6 6l12 12M18 6L6 18" {...common} />}
      {name === 'leaf' && (
        <>
          <Path d="M12 21v-7" {...common} />
          <Path d="M12 14c-4 0-6-3-6-6 3 0 6 2 6 6z" {...common} />
          <Path d="M12 12c0-4 3-7 7-7 0 4-3 7-7 7z" {...common} />
        </>
      )}
      {name === 'flame' && (
        <Path
          d="M12 3c.6 3-2.2 4.6-2.2 7.2a2.2 2.2 0 0 0 4.4 0c0-.8-.3-1.6-.7-2.2C15.6 9.6 17 11.8 17 14.2a5 5 0 0 1-10 0C7 10 10.4 7.6 12 3z"
          fill={fill ?? color}
        />
      )}
    </Svg>
  );
}
