// 칸 위치 바꾸기: a split pane dragged by its handle onto another trades places with it — the charts
// themselves (drawings, interval), the active one following; Esc and a drop on itself change nothing;
// the split's sizes stay; the order is saved; a phone and a maximized pane have no handle.
// Usage: node scripts/check-pane-swap.mjs [screenshot folder]   (dev server on :5173)
import { chromium } from 'playwright';

const out = process.argv[2];
const fails = [];
const errors = [];
const check = (name, ok, detail = '') => {
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? ` — ${detail}` : ''}`);
  if (!ok) fails.push(name);
};
const browser = await chromium.launch();
const page = await (await browser.newContext({ viewport: { width: 1440, height: 860 } })).newPage();
page.on('pageerror', (e) => errors.push(e.message));
const loaded = (n) => page.waitForFunction((n) => window.multi?.charts.length >= n && window.multi.charts.every((c) => c.bars.length > 20), n, { timeout: 30000 });
const order = () => page.evaluate(() => window.multi.charts.map((c) => c.symbolInfo?.symbol).join(' '));
const active = () => page.evaluate(() => window.multi.activeChart.symbolInfo?.symbol);
const panes = () => page.locator('.fnc-grid .fnc-pane');
const center = async (i) => {
  const b = await panes().nth(i).boundingBox();
  return [b.x + b.width / 2, b.y + b.height / 2];
};
const grab = async (i) => {
  await panes().nth(i).hover({ position: { x: 200, y: 200 } });
  const b = await panes().nth(i).locator('.fnc-pane-move').boundingBox();
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
  await page.mouse.down();
};

await page.goto('http://localhost:5173/multi.html');
await page.evaluate(() => localStorage.clear());
await page.goto('http://localhost:5173/multi.html?layout=2-cols&panes=2');
await loaded(2);
const [A, B] = (await order()).split(' ');
await page.evaluate(() => {
  const c = window.multi.charts[0];
  const at = (i) => ({ time: c.bars.at(i).time, price: c.bars.at(i).close });
  c.addDrawing({ type: 'trendline', points: [at(-20), at(-5)] });
});
// Uneven sizes: they belong to the places, not the charts.
const bar = await page.locator('.fnc-splitter-row').boundingBox();
await page.mouse.move(bar.x, 400);
await page.mouse.down();
await page.mouse.move(bar.x - 200, 400, { steps: 4 });
await page.mouse.up();
const widths = () => page.evaluate(() => [...document.querySelectorAll('.fnc-grid .fnc-pane')].map((p) => Math.round(p.getBoundingClientRect().width)).join(' '));
const before = await widths();

await grab(0);
await page.mouse.move(...(await center(1)), { steps: 6 });
check('the pane under the pointer is marked', (await page.locator('.fnc-pane-drop').count()) === 1);
if (out) await page.screenshot({ path: `${out}/swap-1-drag.png` });
await page.keyboard.press('Escape');
await page.mouse.up();
check('Esc: nothing moves', (await order()) === `${A} ${B}`);
check('Esc: no mark left', (await page.locator('.fnc-pane-drop, .fnc-pane-ghost, .fnc-pane-moving').count()) === 0);

await grab(0);
await page.mouse.move(300, 500, { steps: 4 });
await page.mouse.up();
check('dropped on itself: nothing moves', (await order()) === `${A} ${B}`);

await grab(0);
await page.mouse.move(...(await center(1)), { steps: 6 });
await page.mouse.up();
await page.waitForTimeout(400);
check('dropped on the other: they trade places', (await order()) === `${B} ${A}`, await order());
const shown = await page.locator('.fnc-grid .fnc-pane .fnc-legend-title b').allTextContents();
const names = await page.evaluate(() => window.multi.charts.map((c) => c.symbolInfo.name));
check('on the screen too', shown.join() === names.join(), shown.join(' | '));
check('the dragged chart stays the active one', (await active()) === A);
check('its drawing went with it', (await page.evaluate(() => window.multi.charts.map((c) => c.getDrawings().length).join())) === '0,1');
check("the split's sizes stay", (await widths()) === before, `${before} → ${await widths()}`);
if (out) await page.screenshot({ path: `${out}/swap-2-done.png` });

// The toolbar acts on the dragged chart, and clicking the other one still picks it.
await page.evaluate(() => window.multi.setResolution('1W'));
await page.waitForTimeout(600);
check('the toolbar acts on it', (await page.evaluate(() => window.multi.charts.map((c) => c.currentResolution).join())) === '1D,1W');
await page.mouse.click(...(await center(0)));
check('the other one can be picked', (await active()) === B);

await page.goto('http://localhost:5173/multi.html');
await loaded(2);
await page.waitForTimeout(600);
check('saved in the new order', (await order()) === `${B} ${A}`, await order());

// Four: a diagonal swap leaves the other two.
await page.goto('http://localhost:5173/multi.html?layout=4-grid');
await page.waitForFunction(() => window.multi?.charts.length === 4 && window.multi.charts.every((c) => c.symbolInfo), null, { timeout: 30000 });
await page.waitForTimeout(800);
const four = (await order()).split(' ');
await grab(0);
await page.mouse.move(...(await center(3)), { steps: 6 });
await page.mouse.up();
check('four charts: only the two trade', (await order()) === [four[3], four[1], four[2], four[0]].join(' '), await order());

await page.evaluate(() => window.multi.toggleMaximize(0));
await page.waitForTimeout(300);
check('maximized: no handle', (await page.locator('.fnc-grid .fnc-pane-move').count()) === 0);
await page.evaluate(() => window.multi.toggleMaximize());
await page.setViewportSize({ width: 390, height: 800 });
await page.waitForTimeout(400);
check('a phone: no handle', (await page.locator('.fnc-grid .fnc-pane-move').count()) === 0);

check('no page errors', errors.length === 0, errors.join(' | '));
await browser.close();
if (fails.length) process.exit(1);
