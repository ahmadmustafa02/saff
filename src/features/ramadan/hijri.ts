/**
 * Hijri date for Ramadan features. Uses the Umm al-Qura calendar when the device supports it,
 * otherwise the standard tabular (Kuwaiti) algorithm. `offset` (−1…+1 days) lets people match
 * their local moon sighting, which often differs by a day.
 */
export type Hijri = { day: number; month: number; year: number };

function tabular(date: Date): Hijri {
  const jd = Math.floor(date.getTime() / 86400000 + 2440587.5 + 0.5);
  const l0 = jd - 1948440 + 10632;
  const n = Math.floor((l0 - 1) / 10631);
  const l1 = l0 - 10631 * n + 354;
  const j =
    Math.floor((10985 - l1) / 5316) * Math.floor((50 * l1) / 17719) + Math.floor(l1 / 5670) * Math.floor((43 * l1) / 15238);
  const l2 = l1 - Math.floor((30 - j) / 15) * Math.floor((17719 * j) / 50) - Math.floor(j / 16) * Math.floor((15238 * j) / 43) + 29;
  const month = Math.floor((24 * l2) / 709);
  const day = l2 - Math.floor((709 * month) / 24);
  const year = 30 * n + j - 30;
  return { day, month, year };
}

export function hijriFor(date: Date, offset = 0): Hijri {
  const d = new Date(date);
  d.setDate(d.getDate() + offset);
  try {
    const parts = new Intl.DateTimeFormat('en-u-ca-islamic-umalqura-nu-latn', { day: 'numeric', month: 'numeric', year: 'numeric' }).formatToParts(d);
    const get = (t: string) => Number(parts.find((p) => p.type === t)?.value);
    const h = { day: get('day'), month: get('month'), year: get('year') };
    if (h.day > 0 && h.month > 0 && h.month <= 12) return h;
  } catch {
    // fall back below
  }
  return tabular(d);
}

export function ramadanDay(date: Date, offset = 0): number | null {
  const h = hijriFor(date, offset);
  return h.month === 9 ? h.day : null;
}

/** The Islamic night begins at Maghrib: the evening of Ramadan 20 is the 21st night. */
export function isOddLastTenEvening(date: Date, offset = 0): number | null {
  const day = ramadanDay(date, offset);
  if (day === null) return null;
  const night = day + 1;
  return night >= 21 && night <= 29 && night % 2 === 1 ? night : null;
}
