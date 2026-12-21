/**
 * The chart's languages. Korean and English are built in; any other language code works too:
 * its words come from `registerChartStrings` (English for whatever it leaves out), and dates
 * and numbers from Intl in that language.
 */
export type BuiltinLocale = 'ko' | 'en';
/** 'ko', 'en', or any BCP 47 code ('ja', 'zh-TW'…). */
export type Locale = BuiltinLocale | (string & {});

/**
 * A name in several languages: English always, any others by locale code. A language that
 * isn't there reads as English (`localize`).
 */
export interface Localized {
  readonly en: string;
  readonly [locale: string]: string | undefined;
}

/** The text for `locale`: its own, else the base language's ('zh' for 'zh-TW'), else English. */
export function localize(text: Localized, locale: Locale): string {
  return text[locale] ?? text[baseLanguage(locale)] ?? text.en;
}

/** 'zh-TW' → 'zh'. */
function baseLanguage(locale: string): string {
  const dash = locale.indexOf('-');
  return dash > 0 ? locale.slice(0, dash) : locale;
}

const intlChecked = new Map<string, string>();
/**
 * The Intl locale for dates and numbers: 'ko' → 'ko-KR', 'en' → 'en-US', others as given — or
 * 'en-US' when Intl refuses the code ('en_US', '') instead of throwing a RangeError mid-draw.
 */
export function intlLocale(locale: Locale): string {
  if (locale === 'ko') return 'ko-KR';
  if (locale === 'en') return 'en-US';
  let checked = intlChecked.get(locale);
  if (checked === undefined) {
    try {
      checked = Intl.getCanonicalLocales(locale)[0] ?? 'en-US';
    } catch {
      checked = 'en-US';
    }
    intlChecked.set(locale, checked);
  }
  return checked;
}

/** Every word the chart draws on its canvas (the widget's own words live in @funnest/charts-ui). */
export interface ChartStrings {
  /** The visible range's high / low marks. */
  high: string;
  low: string;
  /** The watermark while replaying. */
  replay: string;
  /** Trade marks and order lines. */
  trading: { buy: string; sell: string; position: string; alert: string };
  /** The fill marks' tooltip. */
  tooltip: { buy: string; sell: string; liquidation: string; fills: (n: number) => string; price: string; avg: string; qty: string };
  /** The screenshot's legend. */
  legend: { open: string; high: string; low: string; close: string; volume: string; volumePane: string };
  /** Sun … Sat, for the crosshair's date. */
  weekdays: readonly [string, string, string, string, string, string, string];
  /** The time axis' labels where a year, month or day begins. */
  axisYear: (year: number) => string;
  axisMonth: (month: number) => string;
  axisDay: (day: number) => string;
  /** The market close line's date, from Intl's parts in this language. */
  closeDate: (parts: { month: string; day: string; weekday: string }) => string;
  /** Intl's month form for that date. */
  closeDateMonth: 'short' | 'numeric' | 'long';
  /** Volume units, largest first: [1e9, 'B'] … */
  compactUnits: readonly (readonly [number, string])[];
  /** The extended-hours price line. */
  preMarket: string;
  afterHours: string;
  /** The legend for delayed prices. */
  delayed: (minutes: number) => string;
  /** Interval names; `long` is the interval menu's form ('1일' where the chip says '일'). */
  interval: {
    ticks: (n: number) => string;
    seconds: (n: number) => string;
    minutes: (n: number) => string;
    hours: (n: number) => string;
    days: (n: number, long: boolean) => string;
    weeks: (n: number, long: boolean) => string;
    months: (n: number, long: boolean) => string;
    years: (n: number) => string;
  };
  /** The measure tool's stats: bars spanned, and days / hours / minutes. */
  bars: (n: number) => string;
  span: { days: string; hours: string; minutes: string };
}

const MONTHS_EN = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

const EN: ChartStrings = {
  high: 'High',
  low: 'Low',
  replay: 'Replay',
  trading: { buy: 'Buy', sell: 'Sell', position: 'Avg', alert: 'Alert' },
  tooltip: { buy: 'Buy', sell: 'Sell', liquidation: 'Liquidation', fills: (n) => `${n} fills`, price: 'Price', avg: 'Avg', qty: 'Qty' },
  legend: { open: 'O', high: 'H', low: 'L', close: 'C', volume: 'Vol', volumePane: 'Volume' },
  weekdays: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'],
  axisYear: (y) => String(y),
  axisMonth: (m) => MONTHS_EN[m - 1] ?? String(m),
  axisDay: (d) => String(d),
  closeDate: (p) => `${p.month} ${p.day} (${p.weekday})`,
  closeDateMonth: 'short',
  compactUnits: [
    [1e9, 'B'],
    [1e6, 'M'],
    [1e3, 'K'],
  ],
  preMarket: 'Pre-market',
  afterHours: 'After-hours',
  delayed: (m) => `${m} min delayed`,
  interval: {
    ticks: (n) => `${n}T`,
    seconds: (n) => `${n}s`,
    minutes: (n) => `${n}m`,
    hours: (n) => `${n}h`,
    days: (n) => `${n}D`,
    weeks: (n) => `${n}W`,
    months: (n) => `${n}M`,
    years: (n) => `${n}Y`,
  },
  bars: (n) => `${n} bars`,
  span: { days: 'd', hours: 'h', minutes: 'm' },
};

const KO: ChartStrings = {
  high: '최고',
  low: '최저',
  replay: '리플레이',
  trading: { buy: '매수', sell: '매도', position: '평균단가', alert: '알림' },
  tooltip: { buy: '매수', sell: '매도', liquidation: '청산', fills: (n) => `${n}건`, price: '체결가', avg: '평균가', qty: '수량' },
  legend: { open: '시', high: '고', low: '저', close: '종', volume: '거래량', volumePane: '거래량' },
  weekdays: ['일', '월', '화', '수', '목', '금', '토'],
  axisYear: (y) => `${y}년`,
  axisMonth: (m) => `${m}월`,
  axisDay: (d) => `${d}일`,
  closeDate: (p) => `${p.month}. ${p.day}. (${p.weekday})`,
  closeDateMonth: 'numeric',
  compactUnits: [
    [1e12, '조'],
    [1e8, '억'],
    [1e4, '만'],
  ],
  preMarket: '프리마켓',
  afterHours: '애프터마켓',
  delayed: (m) => `${m}분 지연`,
  interval: {
    ticks: (n) => `${n}틱`,
    seconds: (n) => `${n}초`,
    minutes: (n) => `${n}분`,
    hours: (n) => `${n}시간`,
    days: (n, long) => (n === 1 && !long ? '일' : `${n}일`),
    weeks: (n, long) => (n === 1 && !long ? '주' : `${n}주`),
    months: (n, long) => (n === 1 && !long ? '월' : `${n}개월`),
    years: (n) => `${n}년`,
  },
  bars: (n) => `${n}봉`,
  span: { days: '일', hours: '시간', minutes: '분' },
};

/** The built-in words, for starting a language of your own (`registerChartStrings`). */
export const CHART_STRINGS: Readonly<Record<BuiltinLocale, ChartStrings>> = { ko: KO, en: EN };

type Groups = 'trading' | 'tooltip' | 'legend' | 'interval' | 'span';
/** Some of a language's words: the groups (trading, interval…) word by word too. */
export type ChartStringsPatch = Partial<Omit<ChartStrings, Groups>> & { [K in Groups]?: Partial<ChartStrings[K]> };

const registered = new Map<string, ChartStrings>();

/**
 * Adds (or replaces) a language's canvas words: what `strings` leaves out stays English. Charts
 * set to that locale use them from their next draw.
 */
export function registerChartStrings(locale: string, strings: ChartStringsPatch): void {
  const base = locale === 'ko' ? KO : EN;
  registered.set(locale, {
    ...base,
    ...strings,
    trading: { ...base.trading, ...strings.trading },
    tooltip: { ...base.tooltip, ...strings.tooltip },
    legend: { ...base.legend, ...strings.legend },
    interval: { ...base.interval, ...strings.interval },
    span: { ...base.span, ...strings.span },
  });
}

/** The canvas words for `locale`: registered ones, the built-in ones, else English. */
export function chartStrings(locale: Locale): ChartStrings {
  const base = baseLanguage(locale);
  return registered.get(locale) ?? registered.get(base) ?? (base === 'ko' ? KO : EN);
}
