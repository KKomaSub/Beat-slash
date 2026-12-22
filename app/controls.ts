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
export const keys = [
  ['A', 'S', 'D'],
  ['J', 'K', 'L'],
  ['Q', 'W', 'E'],
  ['U', 'I', 'O'],
];
export const solo = ['Space', 'S', 'D'];
export const kinds = ['slash', 'shield', 'bolt'] as const;
export function localPoint(z: Zone, x: number, y: number) {
  return { x: z.flip ? z.w - x + z.x : x - z.x, y: z.flip ? z.h - y + z.y : y - z.y };
}
export function panelAt(zones: Zone[], x: number, y: number) {
  return zones.findIndex((z) => x >= z.x && x < z.x + z.w && y >= z.y && y < z.y + z.h);
}
