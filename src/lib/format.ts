const pad = (n: number) => String(n).padStart(2, '0');

/** Local calendar date as YYYY-MM-DD (the key prayer logs are stored under). */
export function localDateKey(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/** "5:41" and "PM" separately, so the period can be styled quieter. */
export function formatClock(d: Date): { time: string; period: 'AM' | 'PM' } {
  const h = d.getHours();
  return { time: `${h % 12 || 12}:${pad(d.getMinutes())}`, period: h >= 12 ? 'PM' : 'AM' };
}

export function formatClockFull(d: Date): string {
  const { time, period } = formatClock(d);
  return `${time} ${period}`;
}

/** Live countdown: "38:12", or "1:20:05" over an hour. */
export function formatCountdown(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  return h > 0 ? `${h}:${pad(m)}:${pad(s)}` : `${m}:${pad(s)}`;
}

/** Calm duration for secondary text: "38 min", "1 h 20 min". */
export function formatDuration(ms: number): string {
  const totalMin = Math.max(0, Math.round(ms / 60000));
  const h = Math.floor(totalMin / 60);
  const m = totalMin % 60;
  if (h === 0) return `${m} min`;
  return m === 0 ? `${h} h` : `${h} h ${m} min`;
}

/**
 * "Tuesday, 3 Ramadan". Falls back to the Gregorian date if the device's
 * Intl data has no Islamic calendar.
 */
export function formatHeaderDate(d: Date): string {
  const weekday = d.toLocaleDateString('en-US', { weekday: 'long' });
  try {
    const parts = new Intl.DateTimeFormat('en-u-ca-islamic-umalqura', { day: 'numeric', month: 'long' }).formatToParts(d);
    const day = parts.find((p) => p.type === 'day')?.value;
    const month = parts.find((p) => p.type === 'month')?.value;
    if (day && month && !/^\d+$/.test(month)) return `${weekday}, ${day} ${month}`;
  } catch {
    // fall through to Gregorian
  }
  return `${weekday}, ${d.toLocaleDateString('en-US', { day: 'numeric', month: 'long' })}`;
}
