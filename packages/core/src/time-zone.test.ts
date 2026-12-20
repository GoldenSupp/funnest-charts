import { describe, expect, it } from 'vitest';
import { safeTimeZone, TimeFormatter } from './model/time-format.js';

describe('time zones Intl refuses', () => {
  it('falls back to UTC for a zone like Etc/Unknown (Chrome without an OS zone)', () => {
    expect(safeTimeZone('Etc/Unknown')).toBe('UTC');
    expect(safeTimeZone('')).toBe('UTC');
    expect(safeTimeZone(undefined)).toBe('UTC');
    expect(safeTimeZone('Asia/Seoul')).toBe('Asia/Seoul');
  });

  it('makes a formatter instead of throwing', () => {
    const f = new TimeFormatter('Etc/Unknown', 'en');
    expect(f.timeZone).toBe('UTC');
    expect(f.parts(Date.UTC(2026, 11, 20, 9, 30)).hour).toBe(9);
  });
});
