export const keyboard = [
  ['A', 'S', 'D', 'F'],
  ['H', 'J', 'K', 'L'],
  ['Q', 'W', 'E', 'R'],
  ['U', 'I', 'O', 'P'],
];
export const solo = ['D', 'F', 'J', 'K'];
export type Zone = { x: number; y: number; w: number; h: number; flip: boolean };
export function split(w: number, h: number, n: number, opposed: boolean): Zone[] {
  const cols = n === 1 ? 1 : n === 2 ? (w >= h ? 2 : 1) : n === 3 && w >= 1.45 * h ? 3 : 2;
  const rows = Math.ceil(n / cols);
  return Array.from({ length: n }, (_, i) => {
    const row = Math.floor(i / cols),
      col = i % cols;
    const center = n === 3 && cols === 2 && i === 2;
    return {
      x: ((center ? 0.5 : col) * w) / cols,
      y: (row * h) / rows,
      w: w / cols,
      h: h / rows,
      flip: opposed && rows === 2 && !row,
    };
  });
}
export function distanceSq(x: number, y: number, a: number, b: number, c: number, d: number) {
  const dx = c - a,
    dy = d - b;
  const t = Math.max(0, Math.min(1, ((x - a) * dx + (y - b) * dy) / (dx * dx + dy * dy || 1)));
  return (x - a - dx * t) ** 2 + (y - b - dy * t) ** 2;
}
