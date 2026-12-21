import { describe, expect, it } from 'vitest';
import { chartStrings, intlLocale, localize, registerChartStrings } from './i18n.js';
import { TimeFormatter } from './model/time-format.js';
import { formatCompact } from './price.js';
import { delayLabel, resolutionLabel } from './resolution.js';

describe('chart languages', () => {
  it('reads a name in the locale, its base language, else English', () => {
    const name = { ko: '이동평균', en: 'Moving average', zh: '移动平均' };
    expect(localize(name, 'ko')).toBe('이동평균');
    expect(localize(name, 'zh-TW')).toBe('移动平均');
    expect(localize(name, 'ja')).toBe('Moving average');
  });

  it('keeps Korean and English as they were', () => {
    expect(resolutionLabel('1D', 'ko')).toBe('일');
    expect(resolutionLabel('1D', 'ko', 'long')).toBe('1일');
    expect(resolutionLabel('240', 'ko')).toBe('4시간');
    expect(resolutionLabel('12M', 'en')).toBe('1Y');
    expect(delayLabel(15, 'ko')).toBe('15분 지연');
    expect(formatCompact(1_234_567, 'ko')).toBe('123만');
    expect(formatCompact(1_234_567, 'en')).toBe('1.23M');
    expect(new TimeFormatter('UTC', 'ko').crosshairLabel(Date.UTC(2026, 6, 1), false)).toBe('수 2026-07-01');
  });

  it('draws an unknown language in English, and a registered one in its own words', () => {
    expect(chartStrings('ja').high).toBe('High');
    expect(resolutionLabel('60', 'ja')).toBe('1h');
    expect(intlLocale('ja')).toBe('ja');
    expect(intlLocale('ko')).toBe('ko-KR');
    expect(intlLocale('en_US')).toBe('en-US');
    expect(intlLocale('')).toBe('en-US');
    expect(intlLocale('zh-tw')).toBe('zh-TW');

    registerChartStrings('ja', { high: '高値', weekdays: ['日', '月', '火', '水', '木', '金', '土'], interval: { hours: (n) => `${n}時間` } });
    expect(chartStrings('ja').high).toBe('高値');
    expect(chartStrings('ja').low).toBe('Low');
    expect(resolutionLabel('60', 'ja')).toBe('1時間');
    expect(resolutionLabel('5', 'ja')).toBe('5m');
    expect(new TimeFormatter('UTC', 'ja').crosshairLabel(Date.UTC(2026, 6, 1), false)).toBe('水 2026-07-01');
    expect(chartStrings('ko-KR').high).toBe('최고');
  });
});
