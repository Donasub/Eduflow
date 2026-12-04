/** Smooth SVG path through the points using midpoint quadratic curves. */
export function strokePath(points: [number, number][]): string {
  if (points.length === 0) return '';
  const r = (n: number) => Math.round(n * 10) / 10;
  if (points.length === 1) {
    const [x, y] = points[0];
    return `M ${r(x)} ${r(y)} L ${r(x + 0.1)} ${r(y + 0.1)}`;
  }
  if (points.length === 2) return `M ${r(points[0][0])} ${r(points[0][1])} L ${r(points[1][0])} ${r(points[1][1])}`;
  let d = `M ${r(points[0][0])} ${r(points[0][1])}`;
  for (let i = 1; i < points.length - 1; i++) {
    const [x, y] = points[i];
    const [nx, ny] = points[i + 1];
    d += ` Q ${r(x)} ${r(y)} ${r((x + nx) / 2)} ${r((y + ny) / 2)}`;
  }
  const last = points[points.length - 1];
  d += ` L ${r(last[0])} ${r(last[1])}`;
  return d;
}

/** Drops points closer than minDist to the previous kept point. */
export function simplify(points: [number, number][], minDist = 1.5): [number, number][] {
  if (points.length < 3) return points;
  const out: [number, number][] = [points[0]];
  for (let i = 1; i < points.length - 1; i++) {
    const [px, py] = out[out.length - 1];
    const [x, y] = points[i];
    if (Math.hypot(x - px, y - py) >= minDist) out.push(points[i]);
  }
  out.push(points[points.length - 1]);
  return out;
}

/** Distance from a point to the closest segment of a polyline. Used by the eraser. */
export function distanceToStroke(points: [number, number][], x: number, y: number): number {
  if (points.length === 1) return Math.hypot(points[0][0] - x, points[0][1] - y);
  let best = Infinity;
  for (let i = 0; i < points.length - 1; i++) {
    const [ax, ay] = points[i];
    const [bx, by] = points[i + 1];
    const dx = bx - ax;
    const dy = by - ay;
    const len = dx * dx + dy * dy;
    const t = len ? Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / len)) : 0;
    best = Math.min(best, Math.hypot(ax + t * dx - x, ay + t * dy - y));
  }
  return best;
}
