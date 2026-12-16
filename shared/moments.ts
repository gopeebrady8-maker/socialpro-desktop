/**
 * Marketing moments, worldwide plus country packs. Used by the app (calendar badges) and copied into
 * supabase/functions/_shared/moments.ts for the AI (keep the two files in sync).
 * A brand's `country` (ISO code like 'US', 'GB', 'ZA') picks its pack; brands with no country get the worldwide list.
 * Moving lunar dates (Diwali, Eid, Lunar New Year) are left to the AI, which knows them per year.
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

/** Moments most countries share. */
const GLOBAL: Moment[] = [
  { name: "New Year's Day", date: (y) => d(y, 1, 1), kind: 'holiday' },
  { name: "Valentine's Day", date: (y) => d(y, 2, 14), kind: 'culture' },
  { name: "International Women's Day", date: (y) => d(y, 3, 8), kind: 'culture' },
  { name: 'Easter Sunday', date: (y) => easter(y), kind: 'holiday' },
  { name: 'Earth Day', date: (y) => d(y, 4, 22), kind: 'culture' },
  { name: 'Halloween', date: (y) => d(y, 10, 31), kind: 'culture' },
  { name: 'Black Friday', date: (y) => addDays(nthWeekday(y, 11, 4, 4), 1), kind: 'retail' },
  { name: 'Cyber Monday', date: (y) => addDays(nthWeekday(y, 11, 4, 4), 4), kind: 'retail' },
  { name: 'Festive season starts', date: (y) => d(y, 12, 1), kind: 'season' },
  { name: 'Christmas Day', date: (y) => d(y, 12, 25), kind: 'holiday' },
  { name: "New Year's Eve", date: (y) => d(y, 12, 31), kind: 'culture' },
];
/** Mother's Day / Father's Day on the most common dates (2nd Sunday of May, 3rd Sunday of June). */
const PARENTS: Moment[] = [
  { name: "Mother's Day", date: (y) => nthWeekday(y, 5, 0, 2), kind: 'culture' },
  { name: "Father's Day", date: (y) => nthWeekday(y, 6, 0, 3), kind: 'culture' },
];

const PACKS: Record<string, Moment[]> = {
  ZA: [
    ...PARENTS,
    { name: 'Back to School', date: (y) => nthWeekday(y, 1, 3, 2), kind: 'retail' },
    { name: 'Human Rights Day', date: (y) => d(y, 3, 21), kind: 'holiday' },
    { name: 'Good Friday', date: (y) => addDays(easter(y), -2), kind: 'holiday' },
    { name: 'Family Day', date: (y) => addDays(easter(y), 1), kind: 'holiday' },
    { name: 'Freedom Day', date: (y) => d(y, 4, 27), kind: 'holiday' },
    { name: "Workers' Day", date: (y) => d(y, 5, 1), kind: 'holiday' },
    { name: 'Youth Day', date: (y) => d(y, 6, 16), kind: 'holiday' },
    { name: "National Women's Day", date: (y) => d(y, 8, 9), kind: 'holiday' },
    { name: 'Spring Day', date: (y) => d(y, 9, 1), kind: 'season' },
    { name: 'Heritage Day (Braai Day)', date: (y) => d(y, 9, 24), kind: 'holiday' },
    { name: 'Day of Reconciliation', date: (y) => d(y, 12, 16), kind: 'holiday' },
    { name: 'Day of Goodwill', date: (y) => d(y, 12, 26), kind: 'holiday' },
  ],
  US: [
    ...PARENTS,
    { name: 'Super Bowl Sunday', date: (y) => nthWeekday(y, 2, 0, 2), kind: 'culture' },
    { name: "St Patrick's Day", date: (y) => d(y, 3, 17), kind: 'culture' },
    { name: 'Memorial Day', date: (y) => lastWeekday(y, 5, 1), kind: 'holiday' },
    { name: 'Independence Day', date: (y) => d(y, 7, 4), kind: 'holiday' },
    { name: 'Back to School', date: (y) => d(y, 8, 1), kind: 'retail' },
    { name: 'Labor Day', date: (y) => nthWeekday(y, 9, 1, 1), kind: 'holiday' },
    { name: 'Thanksgiving', date: (y) => nthWeekday(y, 11, 4, 4), kind: 'holiday' },
    { name: 'Small Business Saturday', date: (y) => addDays(nthWeekday(y, 11, 4, 4), 2), kind: 'retail' },
  ],
  CA: [
    ...PARENTS,
    { name: 'Family Day', date: (y) => nthWeekday(y, 2, 1, 3), kind: 'holiday' },
    { name: 'Victoria Day', date: (y) => addDays(d(y, 5, 25), -((d(y, 5, 25).getUTCDay() + 6) % 7)), kind: 'holiday' },
    { name: 'Canada Day', date: (y) => d(y, 7, 1), kind: 'holiday' },
    { name: 'Labour Day', date: (y) => nthWeekday(y, 9, 1, 1), kind: 'holiday' },
    { name: 'Thanksgiving', date: (y) => nthWeekday(y, 10, 1, 2), kind: 'holiday' },
    { name: 'Boxing Day', date: (y) => d(y, 12, 26), kind: 'retail' },
  ],
  GB: [
    { name: 'Mothering Sunday', date: (y) => addDays(easter(y), -21), kind: 'culture' },
    { name: "Father's Day", date: (y) => nthWeekday(y, 6, 0, 3), kind: 'culture' },
    { name: "St Patrick's Day", date: (y) => d(y, 3, 17), kind: 'culture' },
    { name: 'Good Friday', date: (y) => addDays(easter(y), -2), kind: 'holiday' },
    { name: 'Easter Monday', date: (y) => addDays(easter(y), 1), kind: 'holiday' },
    { name: 'Early May bank holiday', date: (y) => nthWeekday(y, 5, 1, 1), kind: 'holiday' },
    { name: 'Spring bank holiday', date: (y) => lastWeekday(y, 5, 1), kind: 'holiday' },
    { name: 'Summer bank holiday', date: (y) => lastWeekday(y, 8, 1), kind: 'holiday' },
    { name: 'Bonfire Night', date: (y) => d(y, 11, 5), kind: 'culture' },
    { name: 'Boxing Day', date: (y) => d(y, 12, 26), kind: 'retail' },
  ],
  AU: [
    { name: 'Australia Day', date: (y) => d(y, 1, 26), kind: 'holiday' },
    { name: 'Good Friday', date: (y) => addDays(easter(y), -2), kind: 'holiday' },
    { name: 'Anzac Day', date: (y) => d(y, 4, 25), kind: 'holiday' },
    { name: "Mother's Day", date: (y) => nthWeekday(y, 5, 0, 2), kind: 'culture' },
    { name: "Father's Day", date: (y) => nthWeekday(y, 9, 0, 1), kind: 'culture' },
    { name: 'Click Frenzy', date: (y) => nthWeekday(y, 11, 2, 2), kind: 'retail' },
    { name: 'Boxing Day', date: (y) => d(y, 12, 26), kind: 'retail' },
  ],
  NZ: [
    { name: 'Waitangi Day', date: (y) => d(y, 2, 6), kind: 'holiday' },
    { name: 'Anzac Day', date: (y) => d(y, 4, 25), kind: 'holiday' },
    { name: "Mother's Day", date: (y) => nthWeekday(y, 5, 0, 2), kind: 'culture' },
    { name: "Father's Day", date: (y) => nthWeekday(y, 9, 0, 1), kind: 'culture' },
    { name: 'Boxing Day', date: (y) => d(y, 12, 26), kind: 'retail' },
  ],
};

/** Countries with their own pack, for the brand form. Others use the worldwide list. */
export const COUNTRIES: { code: string; name: string }[] = [
  { code: '', name: 'Worldwide' },
  { code: 'AU', name: 'Australia' },
  { code: 'CA', name: 'Canada' },
  { code: 'NZ', name: 'New Zealand' },
  { code: 'ZA', name: 'South Africa' },
  { code: 'GB', name: 'United Kingdom' },
  { code: 'US', name: 'United States' },
];
export const countryName = (code: string | null | undefined) => COUNTRIES.find((c) => c.code === (code ?? ''))?.name ?? code ?? 'Worldwide';

/** In South Africa most people are paid on the 25th or the last working day; the weekend after is "payday weekend". */
export function paydayWeekend(year: number, month: number): Date {
  let p = d(year, month, 25);
  const dow = p.getUTCDay();
  if (dow === 6) p = addDays(p, -1);
  if (dow === 0) p = addDays(p, -2);
  return addDays(p, (5 - p.getUTCDay() + 7) % 7); // the Friday on/after payday
}

export function momentsBetween(from: Date, to: Date, country?: string | null): { name: string; date: string }[] {
  const code = (country ?? '').toUpperCase();
  const list = [...GLOBAL, ...(PACKS[code] ?? PARENTS)];
  const out: { name: string; date: string }[] = [];
  for (let y = from.getUTCFullYear(); y <= to.getUTCFullYear(); y++) {
    for (const m of list) {
      const dt = m.date(y);
      if (dt >= from && dt <= to) out.push({ name: m.name, date: dt.toISOString().slice(0, 10) });
    }
    if (code === 'ZA') for (let mo = 1; mo <= 12; mo++) {
      const pd = paydayWeekend(y, mo);
      if (pd >= from && pd <= to) out.push({ name: 'Payday weekend', date: pd.toISOString().slice(0, 10) });
    }
  }
  const seen = new Set<string>();
  return out.sort((a, b) => a.date.localeCompare(b.date)).filter((m) => { const k = m.date + m.name; if (seen.has(k)) return false; seen.add(k); return true; });
}
