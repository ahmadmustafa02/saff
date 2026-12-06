import {
  Nunito_500Medium,
  Nunito_600SemiBold,
  Nunito_700Bold,
  Nunito_800ExtraBold,
  Nunito_900Black,
} from '@expo-google-fonts/nunito';

/**
 * Loaded once in the root layout. Saff uses Nunito, a soft rounded face that matches the clay art.
 * The design reads one step heavier than iOS defaults, so each named weight maps one Nunito step up.
 */
export const fontAssets = {
  Nunito_500Medium,
  Nunito_600SemiBold,
  Nunito_700Bold,
  Nunito_800ExtraBold,
  Nunito_900Black,
};

export type FontWeight = '300' | '400' | '500' | '600' | '700' | '800';

/** Custom fonts on Android ignore `fontWeight`, so each weight maps to its own family. */
export const fontFamily: Record<FontWeight, string> = {
  '300': 'Nunito_500Medium',
  '400': 'Nunito_600SemiBold',
  '500': 'Nunito_700Bold',
  '600': 'Nunito_800ExtraBold',
  '700': 'Nunito_900Black',
  '800': 'Nunito_900Black',
};
