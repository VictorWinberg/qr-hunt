const DECEMBER = 11;
const JANUARY = 0;

interface YearMonth {
  year: number;
  /** Zero-based, as in Date and dayjs */
  month: number;
}

/** The edition to show by default: this year in December, else last year. */
export function rewindYear({ year, month }: YearMonth): number {
  return month === DECEMBER ? year : year - 1;
}

/** The banner is shown while the edition is fresh: December and January. */
export function isRewindSeason({ month }: YearMonth): boolean {
  return month === DECEMBER || month === JANUARY;
}

export function formatKm(metres: number, locale: string): string {
  const km = metres / 1000;
  return new Intl.NumberFormat(locale, {
    maximumFractionDigits: km < 100 ? 1 : 0
  }).format(km);
}

export function formatHour(hour: number): string {
  return `${String(hour).padStart(2, "0")}:00`;
}
