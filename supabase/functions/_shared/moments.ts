/**
 * South African marketing moments. Used by the app (calendar badges) and copied into
 * supabase/functions/_shared/moments.ts for the AI (keep the two files in sync).
 */
export interface Moment { name: string; date: (year: number) => Date; kind: 'holiday' | 'retail' | 'season' | 'culture'; }

const d = (y: number, m: number, day: number) => new Date(Date.UTC(y, m - 1, day));
const lastWeekday = (y: number, m: number, weekday: number) => {
  const last = new Date(Date.UTC(y, m, 0));
  const diff = (last.getUTCDay() - weekday + 7) % 7;
  return d(y, m, last.getUTCDate() - diff);
};
const nthWeekday = (y: number, m: number, weekday: number, n: number) => {
  const first = new Date(Date.UTC(y, m - 1, 1));
  const diff = (weekday - first.getUTCDay() + 7) % 7;
  return d(y, m, 1 + diff + (n - 1) * 7);
};
/** Gregorian Easter (Anonymous algorithm). */
const easter = (y: number) => {
  const a = y % 19, b = Math.floor(y / 100), c = y % 100, dd = Math.floor(b / 4), e = b % 4;
  const f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - dd - g + 15) % 30, i = Math.floor(c / 4), k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31), day = ((h + l - 7 * m + 114) % 31) + 1;
  return d(y, month, day);
};
const addDays = (x: Date, n: number) => new Date(x.getTime() + n * 86400000);

export const SA_MOMENTS: Moment[] = [
  { name: "New Year's Day", date: (y) => d(y, 1, 1), kind: 'holiday' },
  { name: 'Back to School', date: (y) => nthWeekday(y, 1, 3, 2), kind: 'retail' },
  { name: "Valentine's Day", date: (y) => d(y, 2, 14), kind: 'culture' },
  { name: 'Human Rights Day', date: (y) => d(y, 3, 21), kind: 'holiday' },
  { name: 'Good Friday', date: (y) => addDays(easter(y), -2), kind: 'holiday' },
  { name: 'Family Day', date: (y) => addDays(easter(y), 1), kind: 'holiday' },
  { name: 'Freedom Day', date: (y) => d(y, 4, 27), kind: 'holiday' },
  { name: "Workers' Day", date: (y) => d(y, 5, 1), kind: 'holiday' },
  { name: "Mother's Day", date: (y) => nthWeekday(y, 5, 0, 2), kind: 'culture' },
  { name: 'Youth Day', date: (y) => d(y, 6, 16), kind: 'holiday' },
  { name: "Father's Day", date: (y) => nthWeekday(y, 6, 0, 3), kind: 'culture' },
  { name: "National Women's Day", date: (y) => d(y, 8, 9), kind: 'holiday' },
  { name: 'Spring Day', date: (y) => d(y, 9, 1), kind: 'season' },
  { name: 'Heritage Day (Braai Day)', date: (y) => d(y, 9, 24), kind: 'holiday' },
  { name: 'Black Friday', date: (y) => lastWeekday(y, 11, 5), kind: 'retail' },
  { name: 'Festive season starts', date: (y) => d(y, 12, 1), kind: 'season' },
  { name: 'Day of Reconciliation', date: (y) => d(y, 12, 16), kind: 'holiday' },
  { name: 'Christmas Day', date: (y) => d(y, 12, 25), kind: 'holiday' },
  { name: 'Day of Goodwill', date: (y) => d(y, 12, 26), kind: 'holiday' },
  { name: "New Year's Eve", date: (y) => d(y, 12, 31), kind: 'culture' },
];

/** Most South Africans are paid on the 25th or the last working day; the weekend after is "payday weekend". */
export function paydayWeekend(year: number, month: number): Date {
  let p = d(year, month, 25);
  const dow = p.getUTCDay();
  if (dow === 6) p = addDays(p, -1);
  if (dow === 0) p = addDays(p, -2);
  return addDays(p, (5 - p.getUTCDay() + 7) % 7); // the Friday on/after payday
}

export function momentsBetween(from: Date, to: Date): { name: string; date: string }[] {
  const out: { name: string; date: string }[] = [];
  for (let y = from.getUTCFullYear(); y <= to.getUTCFullYear(); y++) {
    for (const m of SA_MOMENTS) {
      const dt = m.date(y);
      if (dt >= from && dt <= to) out.push({ name: m.name, date: dt.toISOString().slice(0, 10) });
    }
    for (let mo = 1; mo <= 12; mo++) {
      const pd = paydayWeekend(y, mo);
      if (pd >= from && pd <= to) out.push({ name: 'Payday weekend', date: pd.toISOString().slice(0, 10) });
    }
  }
  return out.sort((a, b) => a.date.localeCompare(b.date));
}
