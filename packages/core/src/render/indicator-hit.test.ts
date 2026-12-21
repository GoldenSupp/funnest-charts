import { describe, expect, it } from 'vitest';
import { IndicatorHits } from './indicator-hit.js';

describe('IndicatorHits', () => {
  it('hits a line within the tolerance, and not past it', () => {
    const h = new IndicatorHits();
    h.begin('ma');
    h.line([0, 100, 100, 100, 200, 50], '#f00', 1);
    expect(h.hit(50, 103, 5)).toBe('ma');
    expect(h.hit(50, 110, 5)).toBeNull();
    // On the rising part between (100, 100) and (200, 50).
    expect(h.hit(150, 75, 5)).toBe('ma');
  });

  it('a break (NaN) in a line is not hit', () => {
    const h = new IndicatorHits();
    h.begin('st');
    h.line([0, 100, 50, 100, NaN, NaN, 150, 100, 200, 100], '#f00', 1);
    expect(h.hit(25, 100, 3)).toBe('st');
    expect(h.hit(100, 100, 3)).toBeNull();
    expect(h.hit(175, 100, 3)).toBe('st');
  });

  it('the one drawn last wins where two cross', () => {
    const h = new IndicatorHits();
    h.begin('a');
    h.line([0, 100, 200, 100], '#f00');
    h.begin('b');
    h.line([100, 0, 100, 200], '#00f');
    expect(h.hit(100, 100, 4)).toBe('b');
    expect(h.hit(20, 100, 4)).toBe('a');
  });

  it('an outlined box is hit on its edge, a filled one anywhere inside', () => {
    const h = new IndicatorHits();
    h.begin('outline');
    h.rect(10, 10, 100, 100, '#f00', false);
    expect(h.hit(10, 50, 3)).toBe('outline');
    expect(h.hit(60, 60, 3)).toBeNull();
    h.begin('filled');
    h.rect(200, 10, 100, 100, '#0f0', true);
    expect(h.hit(250, 60, 3)).toBe('filled');
  });

  it("a child's series (key 'kid:…') belongs to the child", () => {
    const h = new IndicatorHits();
    h.begin('rsi', ['ma-on-rsi']);
    h.line([0, 10, 100, 10], '#f00', 1, 'rsi');
    h.line([0, 50, 100, 50], '#00f', 1, 'ma-on-rsi:ma');
    expect(h.hit(50, 10, 3)).toBe('rsi');
    expect(h.hit(50, 50, 3)).toBe('ma-on-rsi');
  });

  it('nothing is recorded outside an indicator, and clear() forgets the last frame', () => {
    const h = new IndicatorHits();
    h.line([0, 0, 100, 0], '#f00');
    expect(h.hit(50, 0, 3)).toBeNull();
    h.begin('x');
    h.line([0, 0, 100, 0], '#f00');
    expect(h.has('x')).toBe(true);
    h.clear();
    expect(h.hit(50, 0, 3)).toBeNull();
  });

  it('handles: spaced along a line, at its far end, and at a box corners', () => {
    const h = new IndicatorHits();
    h.begin('ma');
    const pts: number[] = [];
    for (let x = 0; x <= 300; x += 10) pts.push(x, 100);
    h.line(pts, '#f00');
    const along = h.handles('ma', 100);
    expect(along.map((p) => p.x)).toEqual([0, 100, 200, 300]);
    h.begin('box');
    h.rect(10, 20, 30, 40, '#0f0', false, undefined, true);
    expect(h.handles('box')).toHaveLength(4);
    // Histogram bars and the like (handles off) give none.
    h.begin('hist');
    h.rect(0, 0, 5, 5, '#00f');
    expect(h.handles('hist')).toHaveLength(0);
  });
});
