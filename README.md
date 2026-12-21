<div align="center">

<img src="brand/logo-mark.svg" width="72" height="72" alt="Funnest">

# Funnest Charts

Open-source financial charts for investment apps.\
A pro-grade trading chart and lightweight dashboard charts, with your data and your design.

[![npm](https://img.shields.io/npm/v/@funnest/charts-react?color=6C4DFF&label=npm)](https://www.npmjs.com/package/@funnest/charts-react)
[![npm downloads](https://img.shields.io/endpoint?url=https%3A%2F%2Fraw.githubusercontent.com%2Ffunnest-xyz%2Ffunnest-charts%2Fstats%2Fnpm-downloads-total.json)](#npm-downloads)
[![GitHub stars](https://img.shields.io/github/stars/funnest-xyz/funnest-charts?color=6C4DFF&logo=github)](https://github.com/funnest-xyz/funnest-charts)
[![TypeScript](https://img.shields.io/badge/TypeScript-typed-6C4DFF?logo=typescript&logoColor=white)](packages/core)
[![License](https://img.shields.io/badge/license-Apache--2.0-6C4DFF)](LICENSE)

**[Live demo](https://charts.funnest.xyz)** · [Docs](https://charts.funnest.xyz/docs/) · [Examples](examples) · **English** | [한국어](README.ko.md)

</div>

![Trading chart: positions and orders, crosshair, intervals, Heikin Ashi, light and dark](docs/media/hero.en.gif)

## Why

- Runs in your page, not an iframe.\
  Background, fonts and up/down colors follow your design tokens.
- Positions, open orders and fills on the chart, with drag-to-modify orders.
- Mouse and touch: pinch zoom, long-press crosshair, inertial scrolling.
- Speaks your user's language: English, or Korean for a Korean browser, with matching up/down colors.\
  Korean market defaults when it's Korean: KST, KRX sessions and tick sizes, red-up / blue-down.
- No exchange code inside.\
  Connect any exchange or broker through one `Datafeed` interface.\
  Example: [Korean stocks with Kiwoom Securities' REST API](examples/kiwoom) (read-only).

## A closer look

<table>
  <tr>
    <td width="50%" valign="top">
      <img src="docs/media/gallery/orders.en.png" alt="Average price, open orders and fills on the chart"><br>
      <b>Orders on the chart</b><br>
      Average price with live P&amp;L, open orders you drag to a new price or cancel, fills as B/S marks. From one <code>TradingAdapter</code>.
    </td>
    <td width="50%" valign="top">
      <img src="docs/media/gallery/footprint.en.png" alt="Volume footprint chart in dark mode"><br>
      <b>Volume footprint</b><br>
      Bid × ask volume per price, the point of control, imbalances and delta under each bar. Zoom out and it becomes cells, then candles.
    </td>
  </tr>
  <tr>
    <td valign="top">
      <img src="docs/media/gallery/indicators.en.png" alt="Heikin Ashi with Bollinger Bands and RSI in dark mode"><br>
      <b>Chart types and indicators</b><br>
      Candles, hollow, Heikin Ashi, bars, line, area, baseline, Renko, Kagi, line break and point &amp; figure. Indicators on the price or in their own panes, with your own definitions next to the built-ins.
    </td>
    <td valign="top">
      <img src="docs/media/gallery/replay.en.png" alt="Bar replay from a past date"><br>
      <b>Bar replay</b><br>
      Pick a date, a random spot or a range and play the market forward bar by bar, at 1×, 3× or 10×.
    </td>
  </tr>
  <tr>
    <td valign="top">
      <img src="docs/media/gallery/multi.en.png" alt="Four charts in a grid"><br>
      <b>Split layouts</b><br>
      From 2 to 8 charts with <code>createMultiChart</code>, with synced crosshair, time, symbol and interval.
    </td>
    <td valign="top" align="center">
      <img src="docs/media/gallery/phone.en.png" alt="The chart on a phone" width="42%"><br>
      <b>Built for phones too</b><br>
      Touch toolbar, pinch zoom, long-press crosshair.
    </td>
  </tr>
</table>

<sub>The screenshots use Funnest's own drawing set, added through <code>drawingDefinitions</code>. The package ships trend line, horizontal line and Fibonacci, and you add your own tools the same way.</sub>

## Quick start

```bash
npm i @funnest/charts-react
```

```tsx
import { FnChart } from '@funnest/charts-react';

<div style={{ height: 600 }}>
  <FnChart datafeed={myDatafeed} symbol="005930" resolution="1D" />
</div>
```

One package is enough for React.\
It brings in the engine, the trading UI and the chart math automatically.

## Dashboard charts

![Chart components following the pointer](docs/media/components.gif)

For return cards, watchlists and portfolios that don't need a full trading screen.\
They are SVG and safe for server rendering.

```tsx
import { LineChart, ReferenceLine, Point } from '@funnest/charts-react';

<LineChart series={[{ id: 'price', data: prices }]} area="gradient" scrubber={{ showValues: true }}>
  <ReferenceLine dataY={avgPrice} label="Avg. price" />
  <Point seriesId="price" dataX={prices.length - 1} pulse />
</LineChart>
```

| Component | Use |
|---|---|
| `LineChart` · `AreaChart` · `BarChart` | Price history, composition (`stacked`), P&L and volume, horizontal rankings (`layout="horizontal"`) |
| `CandlestickChart` | A small candlestick chart with volume for cards and dashboards |
| `DonutChart` | Portfolio shares as a ring (or a pie), total in the middle |
| `TreemapChart` | Market maps: tiles sized by market cap, colored by change |
| `PercentageBarChart` | Portfolio weights, buy/sell pressure, several rows or vertical columns |
| `CartesianChart` | Compose your own from `Line`, `Area`, `BarPlot`, axes and annotations; several y axes (`yAxisId`) and `[low, high]` ranges for bands and floating bars |
| `XAxis` · `YAxis` · `Scrubber` · `PeriodSelector` | Axes, pointer tracking with value tooltips, period tabs |
| `ReferenceLine` · `Point` · `Legend` | Average/target price lines, trade markers, legends |

## Packages

| Package | What it is |
|---|---|
| [`@funnest/charts-react`](packages/react) | React: the `<FnChart />` trading chart and the SVG chart components |
| [`@funnest/charts-ui`](packages/ui) | Trading chart widget for any framework (`createTradingChart`) |
| [`@funnest/charts`](packages/core) | Canvas engine, indicators and realtime helpers |
| [`@funnest/charts-viz`](packages/viz) | Platform-neutral chart math shared by web and React Native |
| [`@funnest/charts-cli`](packages/cli) | `funnest-charts` command: validate specs, render SVG/PNG/HTML, generate React code |
| [`@funnest/charts-mcp`](packages/mcp) | MCP server for AI tools such as Claude Code and Cursor |

## AI · CLI · MCP

```bash
npx @funnest/charts-cli render spec.json --out chart.png      # spec → PNG / SVG / HTML / React code
claude mcp add funnest-charts -- npx -y @funnest/charts-mcp   # add the MCP server to Claude Code
```

The agent skill is in [`skills/funnest-charts`](skills/funnest-charts/SKILL.md).\
A summary for LLMs is at [`/llms.txt`](https://charts.funnest.xyz/llms.txt).

## Theme

The trading chart follows the OS light/dark setting by default and switches live (`colorScheme: 'system'`).\
Pin it with `'light'` or `'dark'`, or override colors with `theme`.\
The SVG components follow the page's `color-scheme` and the `--fnv-*` CSS variables.

## Language

With no `locale`, the widget uses Korean for a browser set to Korean and English for everyone else.
Up/down colors follow it: red up · blue down for Korean, green up · red down otherwise (`direction: 'kr' | 'global'` to choose).
Replace any word with `strings`, or translate all of them for your language (start from `STRINGS.en`):

```tsx
import { STRINGS } from '@funnest/charts-ui';

<FnChart datafeed={myDatafeed} symbol="AAPL" locale="en" strings={{ addIndicator: 'Add study' }} />
```

Any other language code works too (`locale="ja"`): dates and numbers come from Intl in that language, and every word you haven't translated stays English.
The canvas has its own few words (axis dates, interval names, High / Low, trade marks); add them with `registerChartStrings`:

```ts
import { registerChartStrings } from '@funnest/charts';

registerChartStrings('ja', { high: '高値', low: '安値', weekdays: ['日', '月', '火', '水', '木', '金', '土'], interval: { hours: (n) => `${n}時間` } });
```

Indicator and drawing names are `{ en, ko, … }` objects: add your language's key to your own definitions, and read one with `localize(def.name, locale)`.

## Logo badge (required attribution)

The trading chart shows a small Funnest logo in its bottom-left corner, linking to [charts.funnest.xyz](https://charts.funnest.xyz/).\
Products that include Funnest Charts must show this attribution on or next to every chart ([NOTICE](NOTICE), Apache-2.0 Section 4(d)), and keeping the badge on does it for you.\
If you turn it off with `attribution: false`, or use only `@funnest/charts` or `@funnest/charts-viz`, show "Charts by Funnest" with a link to https://charts.funnest.xyz/ on or next to each chart yourself.

<details>
<summary><b>Development</b></summary>

```bash
pnpm install
pnpm dev          # playground (http://localhost:5173)
pnpm site         # website and docs (http://localhost:3100)
pnpm test         # unit tests
pnpm test:site    # build the website and run browser checks
pnpm typecheck
pnpm build
```

Releases are published from GitHub Actions with npm Trusted Publishing.\
Bump the versions in `packages/*/package.json`, commit, then push a tag such as `git tag v0.1.1 && git push origin v0.1.1`.

</details>

## Star History

<a href="https://www.star-history.com/#funnest-xyz/funnest-charts&Date">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="https://api.star-history.com/svg?repos=funnest-xyz/funnest-charts&type=Date&theme=dark" />
    <source media="(prefers-color-scheme: light)" srcset="https://api.star-history.com/svg?repos=funnest-xyz/funnest-charts&type=Date" />
    <img alt="Funnest Charts star history" src="https://api.star-history.com/svg?repos=funnest-xyz/funnest-charts&type=Date" width="800" />
  </picture>
</a>

## npm Downloads

<a href="https://www.npmjs.com/package/@funnest/charts">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/funnest-xyz/funnest-charts/stats/npm-downloads-dark.svg" />
    <source media="(prefers-color-scheme: light)" srcset="https://raw.githubusercontent.com/funnest-xyz/funnest-charts/stats/npm-downloads.svg" />
    <img alt="Funnest Charts npm downloads" src="https://raw.githubusercontent.com/funnest-xyz/funnest-charts/stats/npm-downloads.svg" width="800" />
  </picture>
</a>

## License

Code is [Apache-2.0](LICENSE), with the attribution notice in [NOTICE](NOTICE): products that include it show "Charts by Funnest" and a link on or next to every chart (the logo badge does this).\
The Funnest name and logos are trademarks and are not covered by the license ([NOTICE](NOTICE)).
