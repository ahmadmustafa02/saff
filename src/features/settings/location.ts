import * as Location from 'expo-location';

import type { CalculationMethodName } from '@/features/prayer/times';

export type Place = { city: string; country: string; latitude: number; longitude: number; isoCountryCode?: string };

/** Quick picks for people who'd rather not share location. */
export const PRESET_CITIES: Place[] = [
  { city: 'Lahore', country: 'Pakistan', latitude: 31.5204, longitude: 74.3587, isoCountryCode: 'PK' },
  { city: 'Karachi', country: 'Pakistan', latitude: 24.8607, longitude: 67.0011, isoCountryCode: 'PK' },
  { city: 'Islamabad', country: 'Pakistan', latitude: 33.6844, longitude: 73.0479, isoCountryCode: 'PK' },
  { city: 'Dubai', country: 'UAE', latitude: 25.2048, longitude: 55.2708, isoCountryCode: 'AE' },
  { city: 'London', country: 'UK', latitude: 51.5072, longitude: -0.1276, isoCountryCode: 'GB' },
  { city: 'New York', country: 'USA', latitude: 40.7128, longitude: -74.006, isoCountryCode: 'US' },
];

/** The calculation method most mosques in that country follow. Users can change it later. */
export function suggestedMethod(isoCountryCode?: string): CalculationMethodName {
  switch (isoCountryCode) {
    case 'PK':
    case 'IN':
    case 'BD':
    case 'AF':
      return 'Karachi';
    case 'SA':
      return 'UmmAlQura';
    case 'AE':
      return 'Dubai';
    case 'QA':
      return 'Qatar';
    case 'KW':
      return 'Kuwait';
    case 'EG':
      return 'Egyptian';
    case 'TR':
      return 'Turkey';
    case 'SG':
    case 'MY':
    case 'ID':
      return 'Singapore';
    case 'US':
    case 'CA':
      return 'NorthAmerica';
    case 'GB':
      return 'MoonsightingCommittee';
    default:
      return 'MuslimWorldLeague';
  }
}

/** Hanafi Asr is the norm across South Asia; elsewhere default to the majority (Shafi) time. */
export function suggestedMadhab(isoCountryCode?: string): 'hanafi' | 'shafi' {
  return ['PK', 'IN', 'BD', 'AF', 'TR'].includes(isoCountryCode ?? '') ? 'hanafi' : 'shafi';
}

export type LocateResult = { ok: true; place: Place } | { ok: false; reason: 'denied' | 'unavailable' };

/** Asks for foreground location once, prefers a recent cached fix, and names the city. */
export async function locateDevice(): Promise<LocateResult> {
  const { status } = await Location.requestForegroundPermissionsAsync();
  if (status !== 'granted') return { ok: false, reason: 'denied' };
  try {
    const pos =
      (await Location.getLastKnownPositionAsync({ maxAge: 1000 * 60 * 60 * 6, requiredAccuracy: 5000 })) ??
      (await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced }));
    const { latitude, longitude } = pos.coords;
    let city = 'Your location';
    let country = '';
    let isoCountryCode: string | undefined;
    try {
      const [addr] = await Location.reverseGeocodeAsync({ latitude, longitude });
      city = addr?.city ?? addr?.subregion ?? addr?.region ?? city;
      country = addr?.country ?? '';
      isoCountryCode = addr?.isoCountryCode ?? undefined;
    } catch {
      // Coordinates are enough for prayer times; the name is cosmetic.
    }
    return { ok: true, place: { city, country, latitude, longitude, isoCountryCode } };
  } catch {
    return { ok: false, reason: 'unavailable' };
  }
}

export const METHOD_LABEL: Partial<Record<CalculationMethodName, string>> = {
  Karachi: 'University of Karachi',
  MuslimWorldLeague: 'Muslim World League',
  UmmAlQura: 'Umm al-Qura, Makkah',
  Dubai: 'Dubai',
  Qatar: 'Qatar',
  Kuwait: 'Kuwait',
  Egyptian: 'Egyptian General Authority',
  Turkey: 'Diyanet, Türkiye',
  Singapore: 'Singapore',
  NorthAmerica: 'ISNA, North America',
  MoonsightingCommittee: 'Moonsighting Committee',
};

export const METHOD_OPTIONS = Object.keys(METHOD_LABEL) as CalculationMethodName[];
