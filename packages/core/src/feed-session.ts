import type { Bar, BarsResult, ConnectionState, Datafeed, Quote, Resolution, SymbolInfo, Unsubscribe } from './types.js';

/** What the session hands back to the chart while it follows a symbol. */
export interface FeedSessionHandlers {
  /** A realtime bar for the symbol being followed. */
  bar(bar: Bar): void;
  /** The feed reconnected (it may have missed bars): load them all again. */
  reconnect(): void;
  /** The connection's state changed (also 'paused' when the session lets go of a hidden tab). */
  connection(state: ConnectionState): void;
  /** Market stats, merged across partial updates; `extendedMoved` when the pre / after-hours price or session changed. */
  quote(quote: Quote, extendedMoved: boolean): void;
}

/**
 * The chart's link to its datafeed: which load is current, the realtime bar and quote
 * subscriptions, the latest quote and connection state, pausing for a hidden tab.
 *
 * Every load, reload, pause and stop starts a new `generation`; work begun under an older one
 * (a page of history, compared symbols' bars, a bar from a subscription let go) is stale and
 * dropped — check with `current(token)`.
 */
export class FeedSession {
  /** Bumped by every load, reload, pause and stop. */
  generation = 0;
  /**
   * What the latest load asked for, until it lands (or fails). The chart's load() and save() go
   * by it rather than what's still on screen: a layout switched away and back before a slow
   * symbol arrives must not keep — or save — the one it was leaving.
   */
  requested: { symbol: string; resolution: Resolution } | null = null;
  /** Latest market stats (merged), for the symbol `quoteSymbol`. */
  quote: Quote | null = null;
  connection: ConnectionState | null = null;
  /** Let go of the feed (a hidden tab) until it shows again. */
  paused = false;
  private bars: Unsubscribe | null = null;
  private quotes: Unsubscribe | null = null;
  private quoteSymbol: string | null = null;
  private quoteToken = 0;

  constructor(
    private readonly feed: Datafeed | undefined,
    private readonly on: FeedSessionHandlers,
  ) {}

  /** Whether work started under `token` (a generation) is still wanted. */
  current(token: number): boolean {
    return token === this.generation;
  }

  /**
   * A new symbol or interval: realtime bars stop (and anything loading is stale). The same
   * symbol at another interval keeps its quote stream — market stats don't change with the
   * interval, so the market bar doesn't blank out.
   */
  begin(symbol: string, resolution: Resolution): { token: number; keepQuotes: boolean } {
    const token = ++this.generation;
    this.paused = false;
    this.requested = { symbol, resolution };
    this.dropBars();
    const keepQuotes = this.quotes !== null && this.quoteSymbol === symbol;
    if (!keepQuotes) this.dropQuotes();
    return { token, keepQuotes };
  }

  /** The load `token` is done (in or failed): nothing is being requested any more. */
  settle(token: number): void {
    if (this.current(token)) this.requested = null;
  }

  /** Reloading what's shown (a reconnect, a tab back): realtime bars stop; quotes stay if still followed. */
  restart(symbol: string): { token: number; keepQuotes: boolean } {
    const token = ++this.generation;
    this.dropBars();
    return { token, keepQuotes: this.quotes !== null && this.quoteSymbol === symbol };
  }

  /** The latest page of bars, `count` of them back from now. */
  latest(info: SymbolInfo, resolution: Resolution, count: number, msPerBar: number): Promise<BarsResult> {
    const feed = this.requireFeed();
    const to = Date.now();
    return feed.getBars(info, resolution, { from: to - msPerBar * count, to, countBack: count });
  }

  /** Follows the feed's realtime bars (and its quotes, unless `keepQuotes`: still subscribed) for the load `token`. */
  follow(info: SymbolInfo, resolution: Resolution, token: number, keepQuotes: boolean): void {
    const feed = this.requireFeed();
    this.bars = feed.subscribeBars(
      info,
      resolution,
      (bar) => {
        if (this.current(token)) this.on.bar(bar);
      },
      () => {
        if (this.current(token)) this.on.reconnect();
      },
      (state) => {
        if (!this.current(token)) return;
        this.connection = state;
        this.on.connection(state);
      },
    );
    if (keepQuotes) return;
    const quoteToken = ++this.quoteToken;
    this.quoteSymbol = info.symbol;
    this.quotes =
      feed.subscribeQuotes?.(info, (quote) => {
        if (quoteToken !== this.quoteToken) return;
        const before = this.quote?.extended;
        this.quote = { ...this.quote, ...quote };
        const after = this.quote.extended;
        this.on.quote(this.quote, before?.price !== after?.price || before?.session !== after?.session);
      }) ?? null;
  }

  /** Lets go of the feed for a hidden tab: nothing is followed and loads in flight are stale. */
  pause(): void {
    this.paused = true;
    this.generation++;
    this.dropBars();
    this.dropQuotes(false);
    this.connection = { status: 'paused' };
    this.on.connection(this.connection);
  }

  /** The chart is going away. */
  stop(): void {
    this.generation++;
    this.dropBars();
    this.dropQuotes(false);
  }

  private dropBars(): void {
    this.bars?.();
    this.bars = null;
  }

  /** Stops the quote stream; `forget` also clears the last quote (another symbol is coming). */
  private dropQuotes(forget = true): void {
    this.quoteToken++;
    this.quotes?.();
    this.quotes = null;
    if (!forget) return;
    this.quote = null;
    this.quoteSymbol = null;
  }

  private requireFeed(): Datafeed {
    if (!this.feed) throw new Error('funnest-charts: setSymbol() requires the `datafeed` option');
    return this.feed;
  }
}
