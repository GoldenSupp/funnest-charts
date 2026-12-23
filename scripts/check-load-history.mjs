// A load overtaken by a newer one, older bars that failed once, and changes kept out of undo.
// Usage: node scripts/check-load-history.mjs [baseUrl]
import { chromium } from 'playwright';

const base = process.argv[2] ?? 'http://localhost:5173';
const errors = [];
const check = (ok, message) => {
  if (!ok) errors.push(message);
  console.log(ok ? '  ok ' : '  FAIL', message);
};
const browser = await chromium.launch();
const page = await (await browser.newContext({ viewport: { width: 1280, height: 820 }, locale: 'ko-KR' })).newPage();
page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
await page.goto(`${base}/?symbol=DEMO:BTCUSDT&resolution=1`);
await page.waitForFunction(() => window.chart?.bars.length > 0, null, { timeout: 20_000 });
await page.waitForTimeout(500);

// 1. Two layouts loaded one after the other, the first one's bars slower: the second one stays.
const overtaken = await page.evaluate(async () => {
  const chart = window.chart;
  const feed = chart.datafeed;
  const getBars = feed.getBars;
  const saved = chart.save();
  const ind = (type) => [{ id: `${type}-x`, type, params: {} }];
  const a = { ...saved, symbol: 'DEMO:005930', resolution: '60', indicators: ind('rsi') };
  const b = { ...saved, symbol: 'DEMO:BTCUSDT', resolution: '5', indicators: ind('macd') };
  feed.getBars = async (info, ...rest) => {
    if (info.symbol.includes('005930')) await new Promise((r) => setTimeout(r, 900));
    return getBars.call(feed, info, ...rest);
  };
  const first = chart.load(a);
  await new Promise((r) => setTimeout(r, 50));
  await Promise.all([first, chart.load(b)]);
  await new Promise((r) => setTimeout(r, 300));
  feed.getBars = getBars;
  return { symbol: chart.symbolInfo.symbol, resolution: chart.currentResolution, types: chart.getIndicators().map((c) => c.type) };
});
console.log('overtaken', JSON.stringify(overtaken));
check(overtaken.symbol.includes('BTCUSDT') && overtaken.resolution === '5' && overtaken.types.join() === 'macd', 'the newer layout stays: symbol, interval and indicators');

// 1b. Another symbol picked while a layout loads: that symbol, with the layout's indicators.
const picked = await page.evaluate(async () => {
  const chart = window.chart;
  const load = chart.load({ ...chart.save(), symbol: 'DEMO:005930', resolution: '60', indicators: [{ id: 'rsi-x', type: 'rsi', params: {} }] });
  await Promise.all([load, chart.setSymbol('DEMO:BTCUSDT', '1')]);
  return { symbol: chart.symbolInfo.symbol, types: chart.getIndicators().map((c) => c.type) };
});
console.log('picked', JSON.stringify(picked));
check(picked.symbol.includes('BTCUSDT') && picked.types.join() === 'rsi', 'a symbol picked meanwhile keeps the layout’s indicators');

// 2. The older page fails: not asked again at once, then asked again and in.
const failing = await page.evaluate(async () => {
  const chart = window.chart;
  const feed = chart.datafeed;
  const getBars = feed.getBars;
  let calls = 0;
  let down = true;
  feed.getBars = (...args) => {
    calls++;
    return down ? Promise.reject(new Error('offline')) : getBars.apply(feed, args);
  };
  const n = chart.bars.length;
  chart.scrollBars(-n);
  await new Promise((r) => setTimeout(r, 1500));
  const whileDown = calls;
  const until = calls;
  await chart.loadHistoryUntil(chart.bars[0].time - 1e9);
  const untilCalls = calls - until;
  down = false;
  await new Promise((r) => setTimeout(r, 8000));
  feed.getBars = getBars;
  return { n, whileDown, untilCalls, after: chart.bars.length };
});
console.log('failing', JSON.stringify(failing));
check(failing.whileDown >= 1 && failing.whileDown <= 2 && failing.untilCalls <= 1, 'a failing page isn’t asked for over and over');
check(failing.after > failing.n, 'and comes in once the feed is back, without opening the symbol again');

// 3. updateIndicator(…, { history: false }): drawn, but not an undo step; the user's own still are.
const undo = await page.evaluate(() => {
  const chart = window.chart;
  while (chart.canUndo) chart.undo();
  const id = chart.getIndicators()[0].id;
  const params = () => chart.getIndicators()[0].params;
  for (let i = 0; i < 150; i++) chart.updateIndicator(id, { params: { ...params(), rev: i } }, { history: false });
  const quiet = chart.canUndo;
  chart.updateIndicator(id, { visible: false });
  chart.updateIndicator(id, { params: { ...params(), rev: 999 } }, { history: false });
  const own = chart.canUndo;
  chart.undo();
  return { quiet, own, visible: chart.getIndicators()[0].visible !== false, left: chart.canUndo };
});
console.log('undo', JSON.stringify(undo));
check(!undo.quiet && undo.own && undo.visible && !undo.left, 'one undo takes back the user’s change, past the redraws');

console.log(errors.length ? `FAILED\n${errors.join('\n')}` : 'all ok');
await browser.close();
process.exit(errors.length ? 1 : 0);
