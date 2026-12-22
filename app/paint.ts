import { heightAboveLine, remaining, type Layout } from './geometry';
import { art } from './sound';
import { BOLT, GUARD, gap, boss, hp, wave, inReach, nextEnemy, type Stats, type Grade } from './rules';
import { keys, solo } from './controls';
type C = CanvasRenderingContext2D;
const tau = Math.PI * 2;
const clamp = (p: number) => Math.max(0, Math.min(1, p));
const white = '#ffffff',
  gold = '#ffdc69',
  aqua = '#68ffff',
  dark = '#08183b';
const colors = ['#5aeaff', '#ff98dd', '#4dfbca', '#ffbc56'];
const grades = {
  perfect: 'PERFECT',
  good: 'GREAT',
  early: '너무 빨라요',
  miss: '놓침',
  bolt: '번개',
  shield: '방어',
};
const fmt = new Intl.NumberFormat('en-US');
function fade(c: C, y: number, h: number, ...colors: string[]) {
  const g = c.createLinearGradient(0, y, 0, y + h);
  colors.forEach((v, i) => g.addColorStop(i / (colors.length - 1), v));
  return g;
}
function disc(c: C, x: number, y: number, r: number, fill: string | CanvasGradient) {
  c.beginPath();
  c.arc(x, y, Math.max(0, r), 0, tau);
  c.fillStyle = fill;
  c.fill();
}
function rect(
  c: C,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
  fill: string | CanvasGradient,
) {
  c.fillStyle = fill;
  c.beginPath();
  c.roundRect(x, y, w, h, r);
  c.fill();
}
function label(
  c: C,
  v: string,
  x: number,
  y: number,
  px: number,
  color = white,
  align: CanvasTextAlign = 'center',
  max = 2048,
  border = true,
) {
  c.font = '900 ' + px.toFixed(1) + 'px Arial,"Noto Sans KR","Malgun Gothic",sans-serif';
  c.textAlign = align;
  c.textBaseline = 'middle';
  c.lineJoin = 'round';
  if (border) {
    c.strokeStyle = '#081538dd';
    c.lineWidth = Math.max(2, px * 0.14);
    c.strokeText(v, x, y, max);
  }
  c.fillStyle = color;
  c.fillText(v, x, y, max);
}
function shape(c: C, p: Path2D, fill: string | CanvasGradient, stroke?: string, lw = 2) {
  if (stroke) {
    c.strokeStyle = stroke;
    c.lineWidth = lw;
    c.stroke(p);
  }
  c.fillStyle = fill;
  c.fill(p);
}
const heart = new Path2D('M0 44C-8 39-48 11-48-15C-48-42-15-52 0-28C15-52 48-42 48-15C48 11 8 39 0 44Z');
const crown = new Path2D('M-44 -29L-21 -6 0 -42 21 -6 44 -29 33 19H-33Z M-34 25H34V35H-34Z');
const diamond = new Path2D('M0 -1L.82 0 0 1 -.82 0Z');
const blade = new Path2D('M19 -6L44 -10 136 -6 162 0 136 6 44 10 19 6Z');
const guard = new Path2D('M23 0L14 -10L11 -26L19 -20L25 -10L36 -6L39 0L36 6L25 10L19 20L11 26L14 10Z');
const icon = [
  new Path2D(
    'M-38 29L-64 3Q-59 -3 -50 0L-30 9L21 -52L62 -61L52 -21L-10 31L-1 49Q2 57 -4 63L-30 40L-54 63L-62 55Z M-15 24L45 -27L52 -49Z',
  ),
  new Path2D(
    'M0 -59Q24 -41 55 -40C55 11 44 45 0 65C-44 45 -55 11 -55 -40Q-24 -41 0 -59Z M0 -41V46C31 28 37 9 39 -27Q16 -31 0 -41Z',
  ),
  new Path2D('M14 -62H54L17 -9H55L-40 70L-13 13H-53Z'),
];
function buttonSprite(i: number, enabled: boolean, r: number) {
  const img = document.createElement('canvas');
  img.width = img.height = Math.ceil(r * 2.35);
  const c = img.getContext('2d')!;
  c.translate(img.width / 2, img.height / 2);
  c.scale(r / 100, r / 100);
  const stops = [
    ['#adfdff', '#257dfa', '#1f45bd'],
    ['#a2fff7', '#1dcdb7', '#1251a1'],
    ['#ffc5ff', '#a353ff', '#4a1bcc'],
  ][i];
  disc(c, 0, 5, 107, '#031232ae');
  disc(c, 0, 0, 103, fade(c, -100, 200, '#fffefa', '#fffbb6', '#da810e', '#fff39d'));
  disc(c, 0, 0, 96, '#0c2767');
  disc(c, 0, 0, 89, fade(c, -90, 180, ...stops));
  disc(c, 0, -2, 80, fade(c, -71, 155, '#ffffff53', '#0949d911', '#02053555'));
  c.beginPath();
  c.arc(0, 0, 80, 3.69, 5.25);
  c.strokeStyle = '#ffffff99';
  c.lineCap = 'round';
  c.lineWidth = 5;
  c.stroke();
  if (!enabled) disc(c, 0, 0, 104, '#051636ac');
  c.translate(0, 4);
  shape(c, icon[i], '#01153966');
  c.translate(0, -5);
  shape(c, icon[i], enabled ? white : '#8da3c8');
  return img;
}
function drawSword(c: C, x: number, y: number, size: number, angle: number, lite: boolean) {
  c.save();
  c.translate(x, y);
  c.rotate(angle);
  c.scale(size / 162, size / 162);
  c.lineJoin = 'round';
  rect(c, -21, -3.5, 50, 7, 3, '#8e5529');
  rect(c, -26, -5, 9, 10, 3, gold);
  if (!lite) {
    c.shadowColor = '#34efff';
    c.shadowBlur = 8;
  }
  shape(
    c,
    blade,
    fade(c, -10, 20, '#ffffff', '#67e6ff', '#ffffff', '#498bff', '#142bb2'),
    '#fff6c1',
    2.4,
  );
  c.shadowBlur = 0;
  c.beginPath();
  c.moveTo(41, -3.6);
  c.lineTo(152, 0);
  c.lineTo(41, 3.6);
  c.fillStyle = '#207ff9';
  c.fill();
  shape(c, guard, fade(c, -25, 50, '#fffdb6', '#e9a021', '#fffea9', '#de730e', '#fff6ae'), '#673812', 2);
  disc(c, 25, 0, 7, '#74301b');
  disc(c, 25, 0, 6, gold);
  disc(c, 25, 0, 4, aqua);
  c.restore();
}
function lives(c: C, s: Stats, x: number, y: number, d: number, t: number) {
  for (let i = 0; i < 3; i++) {
    const live = i < s.hearts,
      age = t - s.last;
    const lost = i === s.hearts && (s.grade === 'miss' || s.grade === 'early') && age < 320;
    c.save();
    c.translate(x + d * (0.5 + i * 1.08), y);
    c.scale(d / 100, d / 100);
    shape(
      c,
      heart,
      live ? fade(c, -36, 78, '#ff9694', '#ff3c4d', '#ca082c') : '#233657',
      live ? '#790e2a' : '#59789d',
      6,
    );
    if (live) {
      disc(c, -26, -20, 7, '#ffffffce');
      disc(c, -15, -28, 3, '#ffe8e1');
    }
    if (lost) {
      const k = 1 + age * 0.003;
      c.scale(k, k);
      c.globalAlpha = clamp(1 - age / 320);
      shape(c, heart, '#ff5762');
    }
    c.restore();
  }
}
function hero(c: C, m: Layout, t: number, age: number, g: Grade | null, lit: boolean, lite: boolean) {
  const { cx, hero: h, ground, w } = m;
  const hit = g === 'miss' || g === 'early';
  const swing = hit && g === 'miss' ? 0 : clamp(1 - age / 355);
  const phase = clamp(age / 128);
  const kick = hit ? Math.sin(Math.PI * clamp(age / 300)) : 0;
  const jump = Math.sin(Math.PI * clamp(age / 280)) * (hit ? 0.08 : 0.32);
  const breath = Math.sin(t * 0.004);
  const x = cx - h * (0.11 + 0.21 * kick - 0.1 * jump),
    y = ground - h * jump;
  const sy = h * (1 + 0.016 * breath);
  c.fillStyle = '#07234a85';
  c.beginPath();
  c.ellipse(x, ground + 1, h * 0.67, h * 0.089, 0, 0, tau);
  c.fill();
  c.save();
  c.translate(x, y);
  c.rotate(-kick * 0.22 + swing * 0.18);
  if (!lite && lit) {
    c.shadowColor = '#ffef6c';
    c.shadowBlur = 10;
  }
  c.drawImage(art.hero!, -h * 0.609, -sy, h * 1.096, sy);
  c.shadowBlur = 0;
  const length = Math.min(h * 1.63, w * 0.397);
  const arc = 2.85 * (1 - (1 - phase) ** 2);
  const a = 0.16 + breath * 0.05 - arc * (1 - clamp((age - 128) / 210) ** 1.25);
  const handX = h * 0.385,
    handY = -sy * 0.365;
  drawSword(c, handX, handY, length, a, lite);
  if (swing > 0 && age < 240) {
    const k = clamp(1 - age / 240);
    c.translate(handX, handY);
    c.rotate(-arc + 0.09);
    const width = length * 1.12,
      span = Math.min(2.26, arc + 0.12);
    c.globalAlpha = k;
    for (let j = 0; j < 2; j++) {
      const r = width * (1 - j * 0.17);
      c.beginPath();
      c.arc(0, 0, r, 0, span);
      c.arc(0, 0, r * (j ? 0.97 : 0.888), span, 0, true);
      c.closePath();
      c.fillStyle = j ? white : g === 'perfect' ? '#ffe265' : '#47faff';
      c.fill();
      c.beginPath();
      c.arc(0, 0, r, 0, span);
      c.lineWidth = h * (j ? 0.015 : 0.049);
      c.strokeStyle = white;
      c.stroke();
    }
  }
  c.restore();
}
function beam(c: C, m: Layout, reach: boolean, until: number, t: number, lite: boolean) {
  const { cx, line, size } = m;
  const len = size * (reach ? 0.73 : 0.66);
  c.save();
  c.translate(cx, line);
  const color = reach ? '#ffec6b' : '#95f8ff';
  const glow = c.createLinearGradient(-len, 0, len, 0);
  glow.addColorStop(0, '#ffffff00');
  glow.addColorStop(0.22, color);
  glow.addColorStop(0.5, white);
  glow.addColorStop(0.78, color);
  glow.addColorStop(1, '#ffffff00');
  const width = Math.max(1.4, size * 0.013);
  if (!lite) {
    c.shadowColor = reach ? '#ffab13' : '#008aff';
    c.shadowBlur = reach ? 18 : 9;
  }
  c.lineCap = 'round';
  c.beginPath();
  c.moveTo(-len, 0);
  c.quadraticCurveTo(0, width * 1.6, len, 0);
  c.strokeStyle = '#06226a77';
  c.lineWidth = width * 3.5;
  c.stroke();
  c.strokeStyle = glow;
  c.lineWidth = width * (reach ? 2 : 1);
  c.stroke();
  for (const dir of [-1, 1]) {
    c.save();
    c.scale(dir, 1);
    const x = len * (0.55 + 0.31 * clamp(until));
    c.beginPath();
    c.moveTo(x + width * 4, -width * 3);
    c.lineTo(x, 0);
    c.lineTo(x + width * 4, width * 3);
    c.strokeStyle = color;
    c.lineWidth = width * 1.7;
    c.stroke();
    c.translate(len, 0);
    const sz = width * (reach ? 5 + 0.5 * Math.sin(t * 0.02) : 3.2);
    c.scale(sz, sz);
    shape(c, diamond, color, white, 0.16);
    c.restore();
  }
  c.restore();
}
function monsters(
  c: C,
  s: Stats,
  diff: number,
  t: number,
  m: Layout,
  theme: number,
  lit: boolean,
  lite: boolean,
) {
  const img = art.monsters[theme];
  const d = remaining(s, diff, t),
    { cx, line, pitch, size } = m;
  let n = s.n;
  for (let j = 0; j < 5; j++) {
    const dist = j ? d + n - s.n : heightAboveLine(s, diff, t, d);
    const bottom = line - dist * pitch;
    if (bottom <= 0) break;
    const big = boss(n);
    const w = size * (big ? 1.135 : 1),
      h = w * 0.892;
    const sway = Math.sin(t * 0.004 + n * 1.57) * w * 0.015;
    const x = cx + sway;
    const snap = j === 0 && lit;
    c.save();
    c.translate(x, bottom);
    if (!lite && (snap || big)) {
      c.shadowBlur = big ? 12 : 15;
      c.shadowColor = big ? '#ff557c' : '#ffed65';
    }
    c.drawImage(img, -w / 2, -h, w, h);
    c.restore();
    if (big) {
      const u = w * 0.42,
        y = bottom - h * 0.83;
      rect(c, x - u / 2 - 2, y - 2, u + 4, h * 0.092 + 4, h * 0.05, '#321032');
      rect(c, x - u / 2, y, (u * hp(n)) / 2, h * 0.092, h * 0.05, '#ee3659');
      label(c, 'HP ' + hp(n) + '/2', x, y + h * 0.052, h * 0.069, white, 'center', u * 0.8);
    }
    n = nextEnemy(n);
  }
}
// Paint the bright cut on a transparent sprite once. Source-atop confines
// the flash to the monster silhouette, including the curved ice and leaves.
const slices = new Map<number, HTMLCanvasElement[]>();
function pieces(theme: number) {
  const cached = slices.get(theme);
  if (cached) return cached;
  const source = art.monsters[theme];
  const pair = [-1, 1].map((dir) => {
    const tile = document.createElement('canvas');
    tile.width = source.naturalWidth;
    tile.height = source.naturalHeight;
    const c = tile.getContext('2d')!,
      w = tile.width,
      h = tile.height;
    const x0 = w * 0.646,
      x1 = w * 0.354,
      edge = dir < 0 ? 0 : w;
    c.beginPath();
    c.moveTo(x0, 0);
    c.lineTo(edge, 0);
    c.lineTo(edge, h);
    c.lineTo(x1, h);
    c.closePath();
    c.clip();
    c.drawImage(source, 0, 0);
    c.globalCompositeOperation = 'source-atop';
    c.beginPath();
    c.moveTo(x0, 0);
    c.lineTo(x1, h);
    c.strokeStyle = colors[theme];
    c.lineWidth = w * 0.075;
    c.stroke();
    c.strokeStyle = white;
    c.lineWidth = w * 0.039;
    c.stroke();
    return tile;
  });
  slices.set(theme, pair);
  return pair;
}
function burst(c: C, s: Stats, diff: number, t: number, m: Layout, theme: number, lite: boolean) {
  const age = Math.max(0, t - s.last),
    g = s.grade;
  if (!g || age > 550 || age < 0) return;
  const { cx, line, size, ground, pitch, h, w } = m;
  const hit = g === 'early' || g === 'miss',
    p = age / 550;
  const color = hit ? '#ff616e' : g === 'perfect' ? gold : g === 'bolt' ? '#df99ff' : aqua;
  const prev = s.n - 1;
  const fall = remaining(s, diff, s.last) - 1;
  const y = line - pitch * fall - size * 0.34;
  c.save();
  if (hit) {
    c.globalAlpha = clamp(0.66 - age / 375);
    c.fillStyle = fade(c, 0, h, '#ff001ba1', '#ff355011', '#fe00201c', '#ff0000bb');
    c.fillRect(0, 0, w, h);
  }
  if (g === 'bolt') {
    c.globalAlpha = 1 - p;
    c.lineJoin = 'round';
    for (let j = 0; j < 3; j++) {
      c.beginPath();
      for (let i = 0; i <= 14; i++)
        c.lineTo(cx + size * 0.12 * Math.sin(i * 5.1 + j + Math.floor(t / 47) * 3), (line * i) / 14);
      c.lineWidth = size * 0.07;
      c.strokeStyle = '#ac53ff9f';
      c.stroke();
      c.lineWidth = size * 0.018;
      c.strokeStyle = white;
      c.stroke();
    }
  }
  if (g === 'shield') {
    c.globalAlpha = 1 - p;
    disc(c, cx, ground - m.hero * 0.47, m.hero * (1 + p * 0.25), '#42ffe467');
    c.strokeStyle = '#a6ffec';
    c.lineWidth = 4;
    c.stroke();
  }
  if (!hit && g !== 'shield' && g !== 'bolt' && s.n % 10 !== 9) {
    const pair = pieces(theme),
      k = size * (boss(prev) ? 1.135 : 1),
      a = age / 460;
    c.globalAlpha = clamp(1 - a * a);
    for (let i = 0; i < pair.length; i++) {
      const dir = i === 0 ? -1 : 1;
      c.save();
      c.translate(cx + dir * k * (0.035 + a * 0.82), y + k * (0.91 * a * a - 0.56 * a));
      c.rotate(dir * a * 1.26);
      c.drawImage(pair[i], -k * 0.5, -k * 0.446, k, k * 0.892);
      c.restore();
    }
  }
  c.globalAlpha = 1 - p;
  const ox = cx,
    oy = hit ? ground - m.hero * 0.7 : g === 'shield' || g === 'bolt' ? line : y;
  for (let i = 0; i < (lite ? 7 : 22); i++) {
    const a = i * 2.4 + prev * 0.54,
      d = size * (0.04 + (0.69 + (i % 5) * 0.19) * Math.sqrt(p));
    const x = ox + Math.cos(a) * d,
      yy = oy + Math.sin(a) * d * 0.81 + p * p * size * 0.8;
    c.strokeStyle = i % 3 === 0 ? white : i % 3 === 1 || hit ? color : colors[theme];
    c.lineWidth = Math.max(1, size * (1 - p) * (0.009 + 0.005 * (i % 4)));
    c.beginPath();
    c.moveTo(x, yy);
    c.lineTo(x + (ox - x) * 0.16, yy + (oy - yy) * 0.16);
    c.stroke();
  }
  c.globalAlpha = clamp(1.7 - 1.9 * p);
  const textSize = Math.min(size * 0.171, w * 0.097) * (1 + 0.24 * Math.max(0, 1 - p * 6));
  c.translate(cx, line - size * (0.48 + 0.25 * p));
  if (!hit) c.transform(1, 0, -0.12, 1, 0, 0);
  label(c, grades[g], 0, 0, textSize, color, 'center', w * 0.9);
  c.restore();
}
function hud(c: C, s: Stats, t: number, m: Layout, player: number, single: boolean, online: boolean) {
  const { w, h, cx } = m;
  const u = Math.min(w / 10, h * 0.052, 54),
    pad = single && !online ? Math.min(w * 0.147, Math.max(47, h * 0.075)) : u * 0.4;
  const cy = Math.max(u * 0.86, Math.min(29, h * 0.08));
  const y = cy + u * 0.85;
  c.fillStyle = fade(c, 0, y + u, '#021236ed', '#061337aa', '#030c2000');
  c.fillRect(0, 0, w, y + u);
  if (!single) label(c, 'P' + (player + 1), pad, cy, u * 0.48, gold, 'left');
  const d = Math.min(w * 0.065, u * 0.74);
  lives(c, s, pad + (single ? 0 : u * 0.86), cy, d, t);
  label(c, fmt.format(s.score), cx, cy + 1, u * 0.84, white, 'center', w * (single ? 0.25 : 0.28));
  const right = w - u * 0.48;
  label(c, String(s.combo), right, cy - u * 0.13, u * 0.63, gold, 'right', w * 0.2);
  label(c, 'COMBO', right, cy + u * 0.34, u * 0.287, '#c5e9ff', 'right');
  const x = u * 0.5,
    end = w - u * 0.84,
    b = Math.max(4, u * 0.194),
    a = x + u * 2.28;
  label(c, 'WAVE ' + wave(s.n), x, y, u * 0.355, white, 'left', u * 2.1);
  rect(c, a - 2, y - b / 2 - 2, end - a + 4, b + 4, b, '#07194de0');
  rect(c, a, y - b / 2, end - a, b, b * 0.5, '#2b4b80');
  const progress = ((s.n % 10) + clamp(1 - (s.due - t) / 1220)) / 10;
  rect(
    c,
    a,
    y - b / 2,
    Math.max(b, (end - a) * progress),
    b,
    b * 0.5,
    fade(c, y - b / 2, b, '#ffffff', '#56fff2', '#09b7f7'),
  );
  for (let i = 1; i < 5; i++) {
    c.fillStyle = '#09194aad';
    c.fillRect(a + ((end - a) * i) / 5, y - b * 0.66, b * 0.32, b * 1.32);
  }
  c.save();
  c.translate(end + 0.23 * u, y);
  c.scale(u * 0.006, u * 0.006);
  shape(c, crown, boss(s.n) ? '#ff5d82' : gold, dark, 7);
  c.restore();
}
function groundTile(m: Layout, theme: number, ratio: number) {
  const img = document.createElement('canvas'),
    { ground, w, h } = m;
  const tall = h - ground,
    hh = tall * 1.15;
  img.width = Math.ceil(w * ratio);
  img.height = Math.ceil(hh * ratio);
  const c = img.getContext('2d')!;
  c.scale(ratio, ratio);
  c.translate(0, 0.15 * tall);
  const rim = [
    ['#e8feff', '#a6dfff', '#5096ed'],
    ['#ffeffa', '#f4aee5', '#aa58bc'],
    ['#fffad0', '#f6d486', '#278cbd'],
    ['#ffe897', '#ff9942', '#944654'],
  ][theme];
  c.fillStyle = fade(c, 0, tall, '#215299ee', '#0b2057f7', '#051339ff');
  c.fillRect(0, 0, w, tall);
  const step = tall * 0.36;
  for (let i = 0; i < w / step; i++) {
    const x = step * i;
    c.fillStyle = i % 2 ? '#5195d427' : '#07215929';
    c.beginPath();
    c.moveTo(x, 0);
    c.lineTo(x + step * 1.2, 0);
    c.lineTo(x - step * 0.31, tall);
    c.lineTo(x - step * 1.12, tall);
    c.fill();
  }
  c.beginPath();
  c.moveTo(0, -tall * 0.035);
  for (let i = 0; i < w / step; i++)
    c.quadraticCurveTo(
      (i + 0.5) * step,
      -tall * (0.04 + 0.045 * Math.sin(i * 4)),
      (i + 1) * step,
      -tall * 0.035,
    );
  c.lineTo(w, tall * 0.1);
  for (let i = Math.ceil(w / step); i >= 0; i--)
    c.quadraticCurveTo(
      i * step,
      tall * (0.18 + 0.07 * Math.sin(i * 6.7)),
      (i - 0.5) * step,
      tall * 0.09,
    );
  c.closePath();
  c.fillStyle = fade(c, -tall * 0.05, tall * 0.21, ...rim);
  c.fill();
  c.strokeStyle = white;
  c.lineWidth = 1;
  c.stroke();
  return img;
}
export class Scene {
  private buttons: HTMLCanvasElement[] = [];
  private floor: HTMLCanvasElement;
  private keyboard = matchMedia('(hover:hover) and (pointer:fine)').matches;
  constructor(
    public m: Layout,
    private theme: number,
    ratio: number,
  ) {
    this.floor = groundTile(m, theme, ratio);
    pieces(theme);
    for (let i = 0; i < 6; i++)
      this.buttons.push(buttonSprite(i % 3, i >= 3, Math.min(130, m.r * ratio * 1.2)));
  }
  draw(
    c: C,
    s: Stats,
    t: number,
    diff: number,
    lite: boolean,
    shake: boolean,
    player: number,
    single: boolean,
    online: boolean,
    follow: string,
  ) {
    const m = this.m,
      { w, h, cx, cy, r, ground, space } = m;
    const dead = s.hearts === 0,
      age = s.grade ? Math.max(0, t - s.last) : Infinity,
      lit = inReach(s, diff, t);
    const action = s.grade === 'shield' ? 1 : s.grade === 'bolt' ? 2 : 0;
    c.save();
    if (shake && age >= 0 && age < 155) {
      const amp = (1 - age / 155) * (s.grade === 'miss' || s.grade === 'early' ? h * 0.009 : h * 0.004);
      c.translate(Math.sin(age * 0.17) * amp, Math.cos(age * 0.1) * amp);
    }
    c.drawImage(this.floor, 0, h - (h - ground) * 1.15, w, (h - ground) * 1.15);
    if (!dead) {
      monsters(c, s, diff, t, m, this.theme, lit, lite);
      beam(c, m, lit, (s.due - t) / gap(s.n, diff), t, lite);
    }
    if (!dead) hero(c, m, t, age, s.grade, lit, lite);
    else if (age < 490) {
      const p = clamp(age / 490);
      c.save();
      c.translate(cx, ground);
      c.rotate(-p * 1.29);
      c.translate(-cx, -ground - m.hero * 0.55 * Math.sin(p * Math.PI));
      c.globalAlpha = 1 - p * p;
      hero(c, m, t, age, 'miss', false, lite);
      c.restore();
    }
    burst(c, s, diff, t, m, this.theme, lite);
    c.restore();
    hud(c, s, t, m, player, single, online);
    if (follow) {
      label(c, '탈락', cx, cy - r * 0.35, r * 0.52, '#ffb2ac');
      label(c, follow + ' 관전 중', cx, cy + r * 0.35, r * 0.51, white, 'center', w * 0.88);
    } else {
      for (let i = 0; i < 3; i++) {
        const x = cx + (i - 1) * space;
        const q = i === 0 ? 1 : i === 1 ? s.guard / GUARD : s.bolt / BOLT;
        const radius =
          r * (i === 0 ? 1.07 : 0.92) * (action === i && age < 150 ? 0.86 + age * 0.00093 : 1);
        if ((i === 0 ? lit : q >= 1) && !dead) {
          disc(
            c,
            x,
            cy,
            radius * (1.15 + 0.035 * Math.cos(t * 0.022)),
            i === 2 ? '#ffc8ff73' : '#fffda373',
          );
          c.lineWidth = radius * 0.045;
          c.strokeStyle = i === 2 ? '#ffcbff' : gold;
          c.stroke();
        }
        const len = radius * 2.35;
        c.drawImage(this.buttons[i + (q >= 1 ? 3 : 0)], x - len / 2, cy - len / 2, len, len);
        if (q > 0 && q < 1) {
          c.beginPath();
          c.arc(x, cy, radius * 0.99, -tau / 4, q * tau - tau / 4);
          c.lineCap = 'round';
          c.lineWidth = radius * 0.107;
          c.strokeStyle = i === 1 ? aqua : '#efabff';
          c.stroke();
        }
        if (this.keyboard && r >= 19) {
          const key = (single ? solo : keys[player])[i];
          const f = radius * 0.36,
            tw = key.length === 1 ? f * 1.62 : f * 3.54;
          rect(c, x - tw * 0.5, cy + radius * 0.64, tw, f * 1.34, f * 0.38, '#041438f5');
          label(c, key, x, cy + radius * 0.64 + f * 0.71, f, white, 'center', tw, false);
        }
      }
    }
    if (t < 0) {
      const num = Math.min(3, Math.ceil(-t / 800));
      label(c, String(num), cx, h * 0.43, Math.min(w * 0.25, h * 0.165), gold);
    }
    if (dead && age >= 220) {
      c.fillStyle = '#030b28a8';
      c.fillRect(0, 0, w, h);
      const f = Math.min(w * 0.105, h * 0.081);
      label(
        c,
        single ? (online ? '탈락' : '게임 오버') : 'P' + (player + 1) + ' 탈락',
        cx,
        h * 0.44,
        f,
        '#ffc3b2',
      );
      label(c, fmt.format(s.score) + '점', cx, h * 0.44 + f * 1.01, f * 0.57);
    }
  }
}
