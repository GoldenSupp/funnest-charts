import { describe, expect, it } from 'vitest';
import { FeedSession, type FeedSessionHandlers } from './feed-session.js';
import type { Bar, ConnectionState, Datafeed, Quote, SymbolInfo } from './types.js';

/** A datafeed whose subscriptions the test drives by hand. */
function fakeFeed() {
  const subs: { symbol: string; resolution: string; bar: (b: Bar) => void; reset: () => void; state: (s: ConnectionState) => void; live: boolean }[] = [];
  const quoteSubs: { symbol: string; push: (q: Partial<Quote>) => void; live: boolean }[] = [];
  const feed: Datafeed = {
    resolveSymbol: async (symbol) => info(symbol),
    getBars: async (_info, _resolution, range) => ({ bars: [{ time: range.to - 60_000, open: 1, high: 1, low: 1, close: 1 }], noMoreData: false }),
    subscribeBars: (i, resolution, bar, reset, state) => {
      const sub = { symbol: i.symbol, resolution, bar, reset: reset ?? (() => {}), state: state ?? (() => {}), live: true };
      subs.push(sub);
      return () => void (sub.live = false);
    },
    subscribeQuotes: (i, push) => {
      const sub = { symbol: i.symbol, push: push as (q: Partial<Quote>) => void, live: true };
      quoteSubs.push(sub);
      return () => void (sub.live = false);
    },
  };
  return { feed, subs, quoteSubs };
}

const info = (symbol: string) => ({ symbol, name: symbol, exchange: 'X', timezone: 'UTC', session: '24x7', pricePrecision: 2, tickSize: 0.01 }) as SymbolInfo;
const bar = (time: number, close = 1): Bar => ({ time, open: close, high: close, low: close, close });

function session() {
  const { feed, subs, quoteSubs } = fakeFeed();
  const got = { bars: [] as Bar[], reconnects: 0, states: [] as ConnectionState[], quotes: [] as { quote: Quote; moved: boolean }[] };
  const handlers: FeedSessionHandlers = {
    bar: (b) => got.bars.push(b),
    reconnect: () => got.reconnects++,
    connection: (s) => got.states.push(s),
    quote: (quote, moved) => got.quotes.push({ quote, moved }),
  };
  return { s: new FeedSession(feed, handlers), subs, quoteSubs, got };
}

/** begin + follow, as the chart does once a symbol's bars are in. */
function load(s: FeedSession, symbol: string, resolution = '1') {
  const { token, keepQuotes } = s.begin(symbol, resolution);
  s.follow(info(symbol), resolution, token, keepQuotes);
  s.settle(token);
  return token;
}

describe('FeedSession', () => {
  it('passes realtime bars on, and drops them from a subscription it let go', () => {
    const { s, subs, got } = session();
    load(s, 'BTC');
    subs[0]!.bar(bar(1));
    load(s, 'ETH');
    expect(subs[0]!.live).toBe(false);
    subs[0]!.bar(bar(2)); // a late one from the old symbol
    subs[1]!.bar(bar(3));
    expect(got.bars.map((b) => b.time)).toEqual([1, 3]);
  });

  it('makes a superseded load stale, and only the latest one settles', () => {
    const { s } = session();
    const first = s.begin('BTC', '1').token;
    const second = s.begin('ETH', '1').token;
    expect(s.current(first)).toBe(false);
    expect(s.current(second)).toBe(true);
    s.settle(first);
    expect(s.requested).toEqual({ symbol: 'ETH', resolution: '1' });
    s.settle(second);
    expect(s.requested).toBeNull();
  });

  it('keeps the quote stream across intervals of the same symbol, not across symbols', () => {
    const { s, quoteSubs, got } = session();
    load(s, 'BTC', '1');
    quoteSubs[0]!.push({ price: 100 });
    load(s, 'BTC', '60');
    expect(quoteSubs).toHaveLength(1);
    expect(quoteSubs[0]!.live).toBe(true);
    expect(s.quote?.price).toBe(100);
    load(s, 'ETH', '60');
    expect(quoteSubs[0]!.live).toBe(false);
    expect(s.quote).toBeNull();
    quoteSubs[0]!.push({ price: 101 }); // late, from BTC
    expect(got.quotes.map((q) => q.quote.price)).toEqual([100]);
  });

  it('merges partial quotes and says when the extended-hours price moved', () => {
    const { s, quoteSubs, got } = session();
    load(s, 'AAPL');
    quoteSubs[0]!.push({ price: 200, changePercent: 1 });
    quoteSubs[0]!.push({ price: 201 });
    quoteSubs[0]!.push({ extended: { price: 202, session: 'post' } });
    quoteSubs[0]!.push({ price: 203 });
    expect(got.quotes.map((q) => q.moved)).toEqual([false, false, true, false]);
    expect(s.quote).toMatchObject({ price: 203, changePercent: 1, extended: { price: 202, session: 'post' } });
  });

  it('asks for a reload on reconnect, only for the symbol it still follows', () => {
    const { s, subs, got } = session();
    load(s, 'BTC');
    subs[0]!.reset();
    expect(got.reconnects).toBe(1);
    load(s, 'ETH');
    subs[0]!.reset();
    expect(got.reconnects).toBe(1);
  });

  it('restarts realtime for a reload, keeping a quote stream still followed', () => {
    const { s, subs, quoteSubs } = session();
    load(s, 'BTC');
    const { token, keepQuotes } = s.restart('BTC');
    expect(keepQuotes).toBe(true);
    expect(subs[0]!.live).toBe(false);
    s.follow(info('BTC'), '1', token, keepQuotes);
    expect(subs).toHaveLength(2);
    expect(quoteSubs).toHaveLength(1);
  });

  it('lets go of everything when paused, and resubscribes quotes after', () => {
    const { s, subs, quoteSubs, got } = session();
    const token = load(s, 'BTC');
    quoteSubs[0]!.push({ price: 100 });
    s.pause();
    expect(s.paused).toBe(true);
    expect(s.current(token)).toBe(false);
    expect(subs[0]!.live).toBe(false);
    expect(quoteSubs[0]!.live).toBe(false);
    expect(got.states.at(-1)).toEqual({ status: 'paused' });
    expect(s.quote?.price).toBe(100); // the last stats stay shown while paused
    subs[0]!.state({ status: 'connected' }); // late, from the stream let go
    expect(got.states).toHaveLength(1);

    const again = s.restart('BTC');
    expect(again.keepQuotes).toBe(false);
    s.follow(info('BTC'), '1', again.token, again.keepQuotes);
    expect(quoteSubs).toHaveLength(2);
  });

  it('stops everything when the chart goes away', () => {
    const { s, subs, quoteSubs } = session();
    const token = load(s, 'BTC');
    s.stop();
    expect(s.current(token)).toBe(false);
    expect(subs[0]!.live).toBe(false);
    expect(quoteSubs[0]!.live).toBe(false);
  });

  it('asks for the latest page of bars, count back from now', async () => {
    const { s } = session();
    const result = await s.latest(info('BTC'), '1', 300, 60_000);
    expect(result.bars).toHaveLength(1);
  });

  it('needs a datafeed to load', () => {
    const s = new FeedSession(undefined, { bar() {}, reconnect() {}, connection() {}, quote() {} });
    expect(() => s.follow(info('BTC'), '1', 1, false)).toThrow(/datafeed/);
  });
});
