import { expect, test, type Page } from '@playwright/test';

/**
 * The chart's canvas and widget, pixel for pixel. The date is fixed (page.clock.setFixedTime:
 * timers still run, so animations finish), the demo feed doesn't tick (?still=1) and
 * Math.random is seeded, so every run draws the same picture.
 */
const T0 = new Date('2026-12-01T06:00:00Z');

async function open(page: Page, query = 'symbol=DEMO:005930&resolution=1D', setup?: string) {
  await page.addInitScript(() => {
    let s = 20261201;
    Math.random = () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
  });
  await page.clock.setFixedTime(T0);
  await page.goto(`/?${query}&still=1`);
  await page.evaluate(() => document.fonts.ready);
  await page.waitForFunction(() => (window as unknown as { chart?: { bars: unknown[] } }).chart?.bars.length);
  if (setup) await page.evaluate(setup);
  await settleFonts(page);
  return page.locator('#chart');
}

/**
 * Pretendard comes in pieces (unicode-range subsets) fetched as the page first draws their
 * letters: wait for them, then let the chart draw again with them (it does on 'loadingdone').
 */
async function settleFonts(page: Page) {
  for (let i = 0; i < 3; i++) {
    await page.waitForFunction(() => document.fonts.status === 'loaded');
    await page.evaluate(() => document.fonts.ready);
    // Long enough for the draw-in, price and axis animations to end.
    await page.waitForTimeout(900);
  }
}

test('candles, Korean', async ({ page }) => {
  const chart = await open(page);
  await expect(chart).toHaveScreenshot('candles-ko.png', { mask: [page.locator('.site-status')] });
});

test('candles, English: axis dates, interval and legend words', async ({ page }) => {
  const chart = await open(page, undefined, 'widget.setLocale("en")');
  await expect(chart).toHaveScreenshot('candles-en.png', { mask: [page.locator('.site-status')] });
});

test('crosshair label with the weekday', async ({ page }) => {
  const chart = await open(page);
  const box = (await page.locator('.fnc-stage').boundingBox())!;
  await page.mouse.move(box.x + box.width * 0.6, box.y + box.height * 0.4);
  await settleFonts(page);
  await expect(chart).toHaveScreenshot('crosshair-ko.png', { mask: [page.locator('.site-status')] });
});

test('indicators and a drawing', async ({ page }) => {
  const chart = await open(
    page,
    undefined,
    `(() => {
      chart.addIndicator('bb');
      chart.addIndicator('rsi');
      const b = chart.bars;
      chart.addDrawing({ type: 'trendline', points: [{ time: b[b.length - 80].time, price: b[b.length - 80].low }, { time: b[b.length - 10].time, price: b[b.length - 10].high }] });
    })()`,
  );
  await expect(chart).toHaveScreenshot('indicators-drawing.png', { mask: [page.locator('.site-status')] });
});

test('intraday, 1 minute', async ({ page }) => {
  const chart = await open(page, 'symbol=DEMO:BTCUSDT&resolution=1');
  await expect(chart).toHaveScreenshot('intraday.png', { mask: [page.locator('.site-status')] });
});

test.describe('retina', () => {
  test.use({ deviceScaleFactor: 2 });
  test('candles at DPR 2', async ({ page }) => {
    const chart = await open(page);
    await expect(chart).toHaveScreenshot('candles-dpr2.png', { mask: [page.locator('.site-status')] });
  });
});

test.describe('dark', () => {
  test.use({ colorScheme: 'dark' });
  test('candles, dark', async ({ page }) => {
    const chart = await open(page);
    await expect(chart).toHaveScreenshot('candles-dark.png', { mask: [page.locator('.site-status')] });
  });
});

test.describe('phone', () => {
  test.use({ viewport: { width: 390, height: 760 }, deviceScaleFactor: 3, hasTouch: true, isMobile: true });
  test('candles on a phone', async ({ page }) => {
    const chart = await open(page);
    await expect(chart).toHaveScreenshot('phone.png', { mask: [page.locator('.site-status')] });
  });
});
