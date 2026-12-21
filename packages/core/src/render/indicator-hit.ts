/**
 * Where each indicator was drawn last frame, for clicking on it (TradingView's: a click on an
 * indicator's line, mark, label, box or table selects that indicator). The drawing code records
 * the shapes as it paints them, in the chart's CSS px (panes stacked, the price pane at 0), so a
 * hit is exactly what's on screen — a script's lines and boxes as much as a moving average.
 */

interface Part {
  id: string;
  color: string;
  /** Points x0, y0, x1, y1 … ('line': a path; 'rect': x, y, w, h). */
  pts: number[];
  kind: 'line' | 'rect';
  /** Line width (a thick line is easier to hit), or for 'rect' whether its inside counts (else its edge). */
  width: number;
  filled: boolean;
  /** The selected indicator shows handles on it (series and lines; not every bar of a histogram). */
  handles: boolean;
  /** Bounding box, for skipping parts far from the pointer. */
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

function segmentDistance(px: number, py: number, ax: number, ay: number, bx: number, by: number): number {
  const dx = bx - ax, dy = by - ay;
  const len = dx * dx + dy * dy;
  const t = len === 0 ? 0 : Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / len));
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
}

export class IndicatorHits {
  private parts: Part[] = [];
  /** The indicator being drawn now, and the ones drawn inside it (지표 위에 지표: series keys `kid:key`). */
  private id = '';
  private kids: readonly string[] = [];

  clear(): void {
    this.parts = [];
  }

  begin(id: string, kids: readonly string[] = []): void {
    this.id = id;
    this.kids = kids;
  }

  /** The indicator a series of the current one belongs to (a child's keys are `childId:key`). */
  private owner(key?: string): string {
    if (key && this.kids.length) {
      const k = key.indexOf(':');
      if (k > 0 && this.kids.includes(key.slice(0, k))) return key.slice(0, k);
    }
    return this.id;
  }

  /** A path through `pts` (x0, y0, x1, y1 …); NaN points break it. */
  line(pts: number[], color: string, width = 1, key?: string, handles = true): void {
    if (!this.id || pts.length < 2) return;
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (let i = 0; i < pts.length; i += 2) {
      const x = pts[i]!, y = pts[i + 1]!;
      if (!Number.isFinite(x) || !Number.isFinite(y)) continue;
      if (x < x0) x0 = x;
      if (x > x1) x1 = x;
      if (y < y0) y0 = y;
      if (y > y1) y1 = y;
    }
    if (x0 > x1) return;
    this.parts.push({ id: this.owner(key), color, pts, kind: 'line', width, filled: false, handles, x0, y0, x1, y1 });
  }

  rect(x: number, y: number, w: number, h: number, color: string, filled = true, key?: string, handles = false): void {
    if (!this.id || ![x, y, w, h].every(Number.isFinite)) return;
    const rx = Math.min(x, x + w), ry = Math.min(y, y + h);
    const rw = Math.abs(w), rh = Math.abs(h);
    this.parts.push({ id: this.owner(key), color, pts: [rx, ry, rw, rh], kind: 'rect', width: 1, filled, handles, x0: rx, y0: ry, x1: rx + rw, y1: ry + rh });
  }

  /** The indicator under (x, y) within `tolerance` px: the one drawn last (on top) wins. */
  hit(x: number, y: number, tolerance: number): string | null {
    for (let k = this.parts.length - 1; k >= 0; k--) {
      const p = this.parts[k]!;
      const pad = tolerance + p.width / 2;
      if (x < p.x0 - pad || x > p.x1 + pad || y < p.y0 - pad || y > p.y1 + pad) continue;
      if (p.kind === 'rect') {
        if (p.filled) return p.id;
        // Its edge only (a box around candles shouldn't take every click inside it).
        const [rx, ry, rw, rh] = p.pts as [number, number, number, number];
        const inside = x > rx + pad && x < rx + rw - pad && y > ry + pad && y < ry + rh - pad;
        if (!inside) return p.id;
        continue;
      }
      const pts = p.pts;
      for (let i = 2; i + 1 < pts.length; i += 2) {
        const ax = pts[i - 2]!, ay = pts[i - 1]!, bx = pts[i]!, by = pts[i + 1]!;
        if (!Number.isFinite(ax) || !Number.isFinite(ay) || !Number.isFinite(bx) || !Number.isFinite(by)) continue;
        if (Math.max(ax, bx) < x - pad || Math.min(ax, bx) > x + pad) continue;
        if (segmentDistance(x, y, ax, ay, bx, by) <= pad) return p.id;
      }
    }
    return null;
  }

  /**
   * Handles to draw on the selected indicator: small squares along its lines (one every `gap` px
   * and at the ends of a short one) and at the corners of its boxes, in the color of each.
   */
  handles(id: string, gap = 56): { x: number; y: number; color: string }[] {
    const out: { x: number; y: number; color: string }[] = [];
    for (const p of this.parts) {
      if (p.id !== id || !p.handles) continue;
      if (p.kind === 'rect') {
        const [rx, ry, rw, rh] = p.pts as [number, number, number, number];
        for (const [x, y] of [[rx, ry], [rx + rw, ry], [rx, ry + rh], [rx + rw, ry + rh]] as const) out.push({ x, y, color: p.color });
        continue;
      }
      const pts = p.pts;
      // Every `gap` px along x, at the path's points nearest those x.
      let next = -Infinity;
      let lastX = NaN, lastY = NaN;
      for (let i = 0; i + 1 < pts.length; i += 2) {
        const x = pts[i]!, y = pts[i + 1]!;
        if (!Number.isFinite(x) || !Number.isFinite(y)) continue;
        if (x >= next) {
          out.push({ x, y, color: p.color });
          next = x + gap;
        }
        lastX = x;
        lastY = y;
      }
      // A line's far end (a script's line, a short series) gets one too.
      const end = out[out.length - 1];
      if (Number.isFinite(lastX) && end && Math.hypot(end.x - lastX, end.y - lastY) > gap / 3) out.push({ x: lastX, y: lastY, color: p.color });
    }
    return out;
  }

  /** Whether `id` drew anything last frame. */
  has(id: string): boolean {
    return this.parts.some((p) => p.id === id);
  }
}
