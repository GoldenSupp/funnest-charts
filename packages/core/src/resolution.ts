import { chartStrings, type Locale } from './i18n.js';
import type { Resolution } from './types.js';

const MINUTE = 60_000;
export const DAY_MS = 86_400_000;

/**
 * Trades per bar of a tick interval ('100T' → 100), or null for a time interval. A tick bar closes
 * after that many trades, however long it took: it has no fixed length.
 */
export function tickCount(resolution: Resolution): number | null {
  const match = /^(\d+)T$/i.exec(resolution.trim());
  return match ? Number(match[1]) : null;
}

/**
 * Approximate duration of a resolution string.
 * Bare numbers are minutes ('1', '15', '240'); suffixes: S (seconds), D, W, M (months ≈ 30d),
 * T (ticks: no fixed length — a second, for what needs a number: paging and ordering).
 */
export function resolutionToMs(resolution: Resolution): number {
  if (tickCount(resolution) !== null) return 1000;
  const match = /^(\d*)([SDWM]?)$/i.exec(resolution.trim());
  if (!match) throw new Error(`funnest-charts: invalid resolution "${resolution}"`);
  const n = match[1] ? Number(match[1]) : 1;
  switch ((match[2] ?? '').toUpperCase()) {
    case 'S':
      return n * 1000;
    case 'D':
      return n * DAY_MS;
    case 'W':
      return n * 7 * DAY_MS;
    case 'M':
      return n * 30 * DAY_MS;
    default:
      return n * MINUTE;
  }
}

export function isIntradayResolution(resolution: Resolution): boolean {
  return resolutionToMs(resolution) < DAY_MS;
}

/**
 * '1' → 1분, '60' → 1시간, '1D' → 일 (short) / 1일 (long), '12M' → 1년.
 * Short labels are for the toolbar chips, long ones for the interval menu.
 */
/** What the legend says for prices `minutes` behind the exchange: '10분 지연' / '10 min delayed'. */
export function delayLabel(minutes: number, locale: Locale): string {
  return chartStrings(locale).delayed(minutes);
}

export function resolutionLabel(resolution: Resolution, locale: Locale, form: 'short' | 'long' = 'short'): string {
  const ticks = tickCount(resolution);
  const words = chartStrings(locale).interval;
  if (ticks !== null) return words.ticks(ticks);
  const match = /^(\d*)([SDWM]?)$/i.exec(resolution.trim());
  if (!match) return resolution;
  const n = match[1] ? Number(match[1]) : 1;
  const unit = (match[2] ?? '').toUpperCase();
  const long = form === 'long';
  switch (unit) {
    case 'S':
      return words.seconds(n);
    case 'D':
      return words.days(n, long);
    case 'W':
      return words.weeks(n, long);
    case 'M':
      if (n % 12 === 0) return words.years(n / 12);
      return words.months(n, long);
    default:
      if (n >= 60 && n % 60 === 0) return words.hours(n / 60);
      return words.minutes(n);
  }
}
