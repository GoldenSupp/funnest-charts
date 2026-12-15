import { timeZoneOffset } from './realtime.js';

const DAY = 86_400_000;
const MINUTE = 60_000;

/**
 * Counts bars where the chart has none (before the first one loaded, after the last) the way the
 * market makes them: only in its session, only on its trading days. Without it a KRX hour chart
 * would count 24 bars a day there (7 in fact), and a drawing anchored out there would sit somewhere
 * else on every timeframe.
 */
export interface TradingClock {
  /** Bars from a fixed origin to `time` (fractional; a time outside the session counts as the next bar's start). */
  barsAt(time: number): number;
  /** Inverse of barsAt(): the time `bars` in. */
  timeAt(bars: number): number;
}

interface Session {
  /** Open, minutes after local midnight. */
  open: number;
  /** Length in minutes (a session past midnight wraps). */
  length: number;
  /** ISO weekdays (1 = Monday) the session opens on. */
  days: Set<number>;
}

/** '0900-1530' or '0900-1530:12345' (ISO weekdays; weekdays when left out). null: '24x7' or unknown. */
export function parseSession(session: string): Session | null {
  const m = /^(\d{2})(\d{2})-(\d{2})(\d{2})(?::([1-7]+))?$/.exec(session.trim());
  if (!m) return null;
  const open = Number(m[1]) * 60 + Number(m[2]);
  const close = Number(m[3]) * 60 + Number(m[4]);
  const length = (((close - open) % 1440) + 1440) % 1440 || 1440;
  return { open, length, days: new Set((m[5] ?? '12345').split('').map(Number)) };
}

/** Day 0 (1970-01-01) was a Thursday: ISO weekday of day `d` (days since the epoch). */
const isoWeekday = (d: number) => ((((d + 3) % 7) + 7) % 7) + 1;

/**
 * The clock for bars of `step` ms on a session market, phased like `anchor` (a bar time the feed
 * gave). Intraday: each trading day's session cut into bars from its open, on the anchor's grid (a
 * 09:30 open on an hourly grid: 09:30, 10:00, 11:00…; the last one shorter). Days (`step` 1–6 days):
 * one bar a trading day at the anchor's time of day, `step / DAY` of them a bar. Longer (weeks,
 * months) or a market open every day: null (the calendar already counts those right).
 */
export function tradingClock(session: string, timeZone: string, step: number, anchor: number): TradingClock | null {
  const s = parseSession(session);
  if (!s || !(step > 0) || step >= 7 * DAY) return null;
  const tradingDays: number[] = [];
  for (let m = 0; m < 7; m++) if (s.days.has(isoWeekday(m))) tradingDays.push(m);
  if (tradingDays.length === 0) return null;
  const perWeek = tradingDays.length;
  // before[m]: trading days among the first m days of a week block (blocks start on day 0's weekday).
  const before = [0];
  for (let m = 0; m < 7; m++) before.push(before[m]! + (s.days.has(isoWeekday(m)) ? 1 : 0));

  const local = (t: number) => t + timeZoneOffset(t, timeZone);
  const utc = (l: number) => l - timeZoneOffset(l - timeZoneOffset(l, timeZone), timeZone);
  const anchorOfDay = (((local(anchor) % DAY) + DAY) % DAY);

  const daily = step >= DAY;
  // The day starts at the session's open (intraday) or at the anchor's time of day (days).
  const open = daily ? anchorOfDay : s.open * MINUTE;
  const length = daily ? DAY : s.length * MINUTE;
  const slotMs = daily ? DAY : step;
  const perBar = daily ? step / DAY : 1;
  // The first bar of a day runs to the grid's first line after the open (the whole step when on it).
  const phase = daily ? 0 : ((((anchorOfDay - open) % step) + step) % step);
  const first = phase > 0 ? Math.min(phase, length) : Math.min(slotMs, length);
  const slots = first >= length ? 1 : 1 + Math.ceil((length - first) / slotMs);
  const slotStart = (j: number) => (j === 0 ? 0 : first + (j - 1) * slotMs);
  const slotEnd = (j: number) => Math.min(length, j === 0 ? first : first + j * slotMs);

  const tradingBefore = (d: number) => {
    const q = Math.floor(d / 7);
    return q * perWeek + before[d - q * 7]!;
  };
  /** Bars into a trading day `r` ms after its open. */
  const within = (r: number) => {
    if (r >= length) return slots;
    const j = r < first ? 0 : Math.min(slots - 1, 1 + Math.floor((r - first) / slotMs));
    const a = slotStart(j);
    return j + (r - a) / (slotEnd(j) - a);
  };

  return {
    barsAt(time) {
      const x = local(time) - open;
      const d = Math.floor(x / DAY);
      const inDay = s.days.has(isoWeekday(d)) ? within(x - d * DAY) : 0;
      return (tradingBefore(d) * slots + inDay) / perBar;
    },
    timeAt(bars) {
      const v = bars * perBar;
      const k = Math.floor(v / slots);
      const rest = v - k * slots;
      // The k-th trading day (counting from day 0's block).
      const q = Math.floor(k / perWeek);
      const d = q * 7 + tradingDays[k - q * perWeek]!;
      const j = Math.min(slots - 1, Math.floor(rest));
      const a = slotStart(j);
      return utc(d * DAY + open + a + (rest - j) * (slotEnd(j) - a));
    },
  };
}

/**
 * Whether the bars keep to the session: at least 9 in 10 of them start in it (or end in it) on a
 * trading day. A feed with bars round the clock under a weekday session (a session that only says
 * when the exchange's own market opens) is counted on the calendar instead.
 */
export function barsKeepSession(times: readonly number[], session: string, timeZone: string, step: number): boolean {
  const s = parseSession(session);
  if (!s || times.length === 0) return false;
  const daily = step >= DAY;
  let inside = 0;
  for (const t of times) {
    const l = t + timeZoneOffset(t, timeZone);
    const day = Math.floor(l / DAY);
    if (daily) {
      // A day bar's time can be its local midnight or the day before's (a feed on UTC days).
      if (s.days.has(isoWeekday(day)) || s.days.has(isoWeekday(day + 1))) inside++;
      continue;
    }
    const x = l - s.open * MINUTE;
    const d = Math.floor(x / DAY);
    const r = x - d * DAY;
    if ((r < s.length * MINUTE && s.days.has(isoWeekday(d))) || (r + step > DAY && s.days.has(isoWeekday(d + 1)))) inside++;
  }
  return inside >= times.length * 0.9;
}
