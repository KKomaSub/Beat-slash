import { gap, type Stats } from './rules';
export type Layout = ReturnType<typeof layout>;
export function layout(w: number, h: number) {
  const hero = Math.min(h * 0.116, w * 0.244),
    ground = h * 0.82;
  const size = Math.min(w * 0.56, h * 0.249),
    pitch = h * 0.217;
  const line = ground - hero - h * 0.056,
    r = Math.min(w * 0.099, h * 0.059);
  const cy = ground + (h - ground) * 0.49;
  const space = Math.min(w * 0.33, h * 0.236);
  return { w, h, ground, hero, size, pitch, line, r, cy, space, cx: w * 0.5 };
}
export function buttonAt(m: Layout, x: number, y: number) {
  const i = Math.round((x - m.cx) / m.space);
  if ((i === 0 || i === 1) && Math.hypot(x - m.cx - i * m.space, y - m.cy) < m.r * 1.22) return i + 1;
  return 0;
}
// Continuous displacement even on an early cut, a two-hit bounce or a multi-kill.
export function remaining(s: Stats, diff: number, t: number) {
  let n = s.n,
    dt = s.due - t,
    d = 0;
  if (dt < 0) return dt / gap(n + 1, diff);
  while (n > 0 && dt > gap(n, diff)) {
    dt -= gap(n--, diff);
    d++;
  }
  return d + dt / gap(n, diff);
}
// At the first hit the boss starts a short ballistic arc. Its starting
// height is the actual contact point, including an early or late cut.
export function heightAboveLine(s: Stats, diff: number, t: number, d = remaining(s, diff, t)) {
  if (s.n % 10 !== 9 || t > s.due) return d;
  const u = Math.max(0, (t - s.last) / (s.due - s.last));
  const start = remaining(s, diff, s.last) - 1;
  return start * (1 - u) + 2.58 * u * (1 - u);
}
