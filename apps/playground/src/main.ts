import type { Locale } from '@funnest/charts';
import { combineDatafeeds } from '@funnest/charts';
import { createTradingChart } from '@funnest/charts-ui';
import { createDemoAccount } from './demo-account';
import { BinanceDatafeed } from './datafeeds/binance';
import { UpbitDatafeed } from './datafeeds/upbit';
import { MockDatafeed } from './mock-datafeed';
import { mountMarketBar } from './site/market-bar';
import './site/site.css';
import { mountStatusBar } from './site/status-bar';

const $ = (id: string) => document.getElementById(id)!;

// One chart, three sources: demo data, Upbit (trade ticks → bars) and Binance (kline stream).
const datafeed = combineDatafeeds({
  // ?still=1: no realtime ticks (tests/visual: the same picture on every run).
  DEMO: new MockDatafeed({ ticks: new URLSearchParams(location.search).get('still') !== '1' }),
  UPBIT: new UpbitDatafeed(),
  BINANCE: new BinanceDatafeed(),
  // USDⓈ-M perpetual futures: adds open interest and funding to the market bar.
  BINANCEF: new BinanceDatafeed({ market: 'usdm', symbols: ['BTCUSDT', 'ETHUSDT', 'SOLUSDT', 'XRPUSDT'] }),
});

// Page theme follows the OS (light/dark) until the user flips the toggle.
const darkQuery = matchMedia('(prefers-color-scheme: dark)');
const setPageTheme = (dark: boolean) => {
  document.documentElement.dataset.theme = dark ? 'dark' : 'light';
  $('theme').textContent = dark ? '라이트' : '다크';
};
setPageTheme(darkQuery.matches);
darkQuery.addEventListener('change', (e) => setPageTheme(e.matches));

const params = new URLSearchParams(location.search);
const widget = createTradingChart($('chart'), {
  datafeed,
  symbol: params.get('symbol') ?? 'DEMO:005930',
  resolution: params.get('resolution') ?? '1D',
  // ?legend=crosshair: values only while the crosshair is on (how phones show them).
  ...(params.get('legend') === 'crosshair' ? { legendValues: 'crosshair' as const } : {}),
  // ?plus=1: the price axis's + (an app's "이 가격에 알림") — to see labels clear of it.
  ...(params.get('plus') ? { priceAxisActions: () => [{ label: '이 가격에 알림', onSelect: () => {} }] } : {}),
  // A script-like indicator (lines, a box, labels from code, as a user's script draws them), added
  // from the console: chart.addIndicator('demo-swings') — to try clicking what indicators draw.
  indicatorDefinitions: [
    {
      type: 'demo-swings',
      name: { ko: '스윙 (데모)', en: 'Swings (demo)' },
      description: { ko: '스크립트처럼 선 · 박스 · 라벨을 그리는 예', en: 'Lines, a box and labels, as a script draws them' },
      overlay: true,
      hidden: true,
      params: [],
      defaults: {},
      title: () => 'Swings',
      compute: (bars) => {
        const lines: { x1: number; y1: number; x2: number; y2: number; color: string; width: number; style: 'solid'; extend: 'none' }[] = [];
        const labels: { bar: number; text: string; location: 'above'; color: string; style: 'box'; align: 'center'; size: 'small' }[] = [];
        let prev: { i: number; v: number } | null = null;
        for (let i = 20; i < bars.length; i += 20) {
          let k = i - 20;
          for (let j = i - 20; j < i; j++) if (bars[j]!.high > bars[k]!.high) k = j;
          const at = { i: k, v: bars[k]!.high };
          if (prev) lines.push({ x1: prev.i, y1: prev.v, x2: at.i, y2: at.v, color: '#F06595', width: 2, style: 'solid', extend: 'none' });
          labels.push({ bar: k, text: 'H', location: 'above', color: '#F06595', style: 'box', align: 'center', size: 'small' });
          prev = at;
        }
        const last = bars.slice(-30);
        const boxes = last.length
          ? [{ left: bars.length - 30, right: bars.length - 1, top: Math.max(...last.map((b) => b.high)), bottom: Math.min(...last.map((b) => b.low)), color: '#15AABF', width: 1, style: 'dashed' as const, extend: 'none' as const }]
          : [];
        return { series: [], precision: null, graphics: { lines, labels, boxes } };
      },
    },
  ],
  // A text tool of the page's own: placing it (or clicking it again once selected) types in place.
  drawingDefinitions: [
    {
      type: 'note',
      name: { ko: '메모', en: 'Note' },
      group: 'annotate',
      icon: '<path d="M4 5h12M10 5v11"/>',
      clicks: 1,
      text: true,
      distance: (g, x, y) => (Math.abs(x - g.points[0]![0] - 40) <= 48 && Math.abs(y - g.points[0]![1]) <= 12 ? 0 : 99),
      render: (d, rc) => {
        const [x, y] = rc.points[0]!;
        rc.painter.text(d.style?.text || '텍스트', x, y, rc.color, 'left', 'middle');
      },
    },
    // A vertical line whose date stays on the time axis (rc.timeBadge), as TradingView's does.
    {
      type: 'vline',
      name: { ko: '수직선', en: 'Vertical line' },
      group: 'level',
      icon: '<path d="M10 3v14"/>',
      clicks: 1,
      distance: (g, x) => Math.abs(x - g.points[0]![0]),
      render: (d, rc) => {
        const x = rc.points[0]![0];
        rc.painter.vLine(x, 0, rc.coords.height, rc.color);
        rc.timeBadge(x, d.points[0]!.time, rc.color);
      },
    },
  ],
  // Host CSS variables: the widget follows the page's [data-theme] switch automatically.
  theme: {
    background: 'var(--bg)',
    surface: 'var(--surface)',
    text: 'var(--text)',
    textSecondary: 'var(--text-2)',
    grid: 'var(--grid)',
    border: 'var(--border)',
    crosshair: 'var(--text-2)',
    up: 'var(--up)',
    down: 'var(--down)',
    fontFamily: "'Pretendard Variable', Pretendard, -apple-system, sans-serif",
  },
});
const { chart } = widget;
// Site-only UI plugged into the widget slots (market stats, status line).
mountMarketBar(widget);
mountStatusBar(widget, { timeZone: 'Asia/Seoul', zoneLabel: 'KST' });
Object.assign(window, { widget, chart });
chart.on('error', (e) => console.error(e));

// Layout persistence: the whole chart state (symbol, interval, type, settings, indicators,
// per-symbol drawings, view) autosaves on every meaningful change and restores on reload.
// A real site would store this per user on its server instead of localStorage.
const LAYOUT_KEY = 'fnc-layout';
const savedLayout = localStorage.getItem(LAYOUT_KEY);
const restore = savedLayout && !params.has('symbol') ? widget.load(JSON.parse(savedLayout)) : Promise.resolve();
void restore
  .catch((e: unknown) => console.warn('Ignoring incompatible saved layout', e))
  .finally(() => {
    if (!savedLayout) chart.addIndicator('ma');
    chart.on('stateChange', () => localStorage.setItem(LAYOUT_KEY, JSON.stringify(widget.save())));
  });

// ── Demo controls ─────────────────────────────────────────────────────

$('theme').onclick = () => setPageTheme(document.documentElement.dataset.theme !== 'dark');

let kr = true;
$('direction').onclick = (e) => {
  kr = !kr;
  const s = document.documentElement.style;
  s.setProperty('--up', kr ? '#f04452' : '#12b886');
  s.setProperty('--down', kr ? '#3182f6' : '#f04452');
  (e.currentTarget as HTMLElement).textContent = kr ? '상승 빨강' : '상승 초록';
};

let locale: Locale = 'ko';
$('locale').onclick = (e) => {
  locale = locale === 'ko' ? 'en' : 'ko';
  widget.setLocale(locale);
  (e.currentTarget as HTMLElement).textContent = locale === 'ko' ? '한국어' : 'English';
};

// Trading demo: a fake account implementing TradingAdapter (fills, average price, orders).
const toast = (text: string) => {
  const el = $('toast');
  el.textContent = text;
  el.dataset.show = 'true';
  clearTimeout(Number(el.dataset.timer));
  el.dataset.timer = String(setTimeout(() => (el.dataset.show = 'false'), 1800));
};
const demoAccount = createDemoAccount(() => chart.bars, toast);
let tradingOn = false;
$('trading').onclick = (e) => {
  tradingOn = !tradingOn;
  chart.setTradingAdapter(tradingOn ? demoAccount : null);
  (e.currentTarget as HTMLElement).textContent = tradingOn ? '매매 데모 끄기' : '매매 데모';
};
