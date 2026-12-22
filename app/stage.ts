import { Board } from './board';
import { distanceSq, keyboard, solo, split, type Zone } from './controls';
import { chart, lengthOf, tracks, levels, type Stats, type Note } from './rules';
import { audio, gifts } from './sound';

type Point = { x: number; y: number; t: number };
type Stroke = { p: number; tail: Point[]; last: Point; down: number; turned: boolean };
type Flash = {
  x: number;
  y: number;
  age: number;
  angle: number;
  size: number;
  lane: number;
  g: number;
  delta: number;
};
type Field = {
  zone: Zone;
  board: Board;
  lane: number;
  line: number;
  top: number;
  floor: HTMLCanvasElement;
  bursts: Flash[];
  hints: number[];
  lastMiss: number;
  shake: number;
  keys: string[];
};
export type Run = {
  song: number;
  diff: number;
  count: number;
  opposed: boolean;
  online: boolean;
  start?: number;
};
const ink = ['#ff476a', '#33d8ff', '#ef73ff', '#52ffb4'];
const players = ['#60faff', '#ff92cb', '#ffd253', '#9cff8a'];
const marks = ['MISS', 'GOOD', 'GREAT', 'PERFECT'];
const colors = ['#ff819e', '#8afbaa', '#5feaff', '#ffe367'];
const pi = Math.PI;
const tau = 2 * pi;
const clamp = (v: number, max = 1) => Math.max(0, Math.min(max, v));
const num = new Intl.NumberFormat('en-US');
type G = CanvasRenderingContext2D;
function line(c: G, x: number, y: number, X: number, Y: number, color: string, w: number) {
  c.strokeStyle = color;
  c.lineWidth = w;
  c.beginPath();
  c.moveTo(x, y);
  c.lineTo(X, Y);
  c.stroke();
}
function label(
  c: G,
  text: string,
  x: number,
  y: number,
  size: number,
  color = '#fff',
  align: CanvasTextAlign = 'center',
  italic = false,
) {
  c.font =
    (italic ? 'italic ' : '') + '900 ' + Math.round(size) + 'px Arial, "Noto Sans KR", sans-serif';
  c.textAlign = align;
  c.textBaseline = 'middle';
  c.lineJoin = 'round';
  c.lineWidth = Math.max(2, size * 0.155);
  c.strokeStyle = '#071333db';
  c.strokeText(text, x, y);
  c.fillStyle = color;
  c.fillText(text, x, y);
}
function ellipse(c: G, x: number, y: number, rx: number, ry: number, color: string, width = 0) {
  c.beginPath();
  c.ellipse(x, y, rx, ry, 0, 0, tau);
  if (width) {
    c.lineWidth = width;
    c.strokeStyle = color;
    c.stroke();
  } else {
    c.fillStyle = color;
    c.fill();
  }
}
function ray(c: G, x: number, y: number, w: number, h: number, color: string) {
  c.fillStyle = color;
  c.beginPath();
  c.moveTo(x - w, y);
  c.lineTo(x, y - h);
  c.lineTo(x + w, y);
  c.lineTo(x, y + h);
  c.closePath();
  c.fill();
}
function geometry(f: Field, z: number, lane: number) {
  const s = 0.17 + 0.83 * z;
  return {
    x: f.zone.w * 0.5 + (lane - 1.5) * f.lane * s,
    y: f.top + (f.line - f.top) * z,
    size: Math.min(f.lane * 1.02, f.zone.h * 0.206) * s,
  };
}
function field(
  zone: Zone,
  board: Board,
  keys: string[],
  pixel: number,
  id: number,
  count: number,
  online: boolean,
): Field {
  const { w, h } = zone;
  const lane = Math.min(w * 0.229, h * 0.269);
  const lineY = h * (h < 330 ? 0.742 : 0.763),
    top = h * (online ? 0.24 : 0.182);
  const canvas = document.createElement('canvas');
  canvas.width = Math.ceil(w * pixel);
  canvas.height = Math.ceil(h * pixel);
  const c = canvas.getContext('2d')!;
  c.scale(pixel, pixel);
  const f = {
    zone,
    board,
    lane,
    line: lineY,
    top,
    floor: canvas,
    bursts: [],
    hints: [0, 0, 0, 0],
    lastMiss: -10,
    shake: 0,
    keys,
  };
  const grad = c.createLinearGradient(0, top, 0, h);
  grad.addColorStop(0, 'rgba(1,13,53,0)');
  grad.addColorStop(0.42, 'rgba(4,16,55,.60)');
  grad.addColorStop(0.94, 'rgba(4,7,41,.87)');
  c.fillStyle = grad;
  c.beginPath();
  c.moveTo(w / 2 - lane * 0.34, top);
  c.lineTo(w / 2 + lane * 0.34, top);
  c.lineTo(w / 2 + lane * 2.8, h);
  c.lineTo(w / 2 - lane * 2.8, h);
  c.fill();
  const rail = c.createLinearGradient(0, top, 0, h);
  rail.addColorStop(0, '#94caff00');
  rail.addColorStop(0.52, '#64c6ff6f');
  rail.addColorStop(1, '#93fcffef');
  for (let i = -2; i <= 2; i++) {
    const x = w / 2 + lane * i,
      s = w / 2 + lane * i * 0.17;
    c.beginPath();
    c.moveTo(s, top);
    c.lineTo(x + ((x - s) * (h - lineY)) / (lineY - top), h);
    c.lineWidth = Math.abs(i) === 2 ? 2 : 1;
    c.strokeStyle = rail;
    c.stroke();
  }
  const shine = c.createLinearGradient(0, lineY - lane * 0.3, 0, lineY + lane * 0.3);
  shine.addColorStop(0, '#18c9ff00');
  shine.addColorStop(0.5, '#43e9ff88');
  shine.addColorStop(1, '#15daff00');
  c.fillStyle = shine;
  c.fillRect(w / 2 - 2 * lane, lineY - 0.3 * lane, lane * 4, 0.6 * lane);
  line(c, w / 2 - 2.09 * lane, lineY, w / 2 + 2.09 * lane, lineY, '#4ceaff', 5);
  line(c, w / 2 - 2.09 * lane, lineY, w / 2 + 2.09 * lane, lineY, 'white', 1.8);
  for (let i = 0; i < 4; i++) {
    const x = w / 2 + (i - 1.5) * lane;
    ellipse(c, x, lineY, 0.436 * lane, 0.232 * lane, '#071831d9');
    ellipse(c, x, lineY, 0.436 * lane, 0.232 * lane, ink[i], Math.max(1.6, lane * 0.025));
    ellipse(c, x, lineY, 0.369 * lane, 0.18 * lane, '#fff9', 1.1);
    ray(c, x, lineY, lane * 0.09, lane * 0.07, ink[i]);
    const y = lineY + (h - lineY) * 0.57,
      r = Math.max(10, Math.min(21, lane * 0.18, h * 0.043));
    c.strokeStyle = '#99d5ff80';
    c.fillStyle = '#1f397999';
    c.lineWidth = 1.2;
    c.beginPath();
    c.roundRect(x - r * 1.2, y - r, r * 2.4, r * 2, r * 0.38);
    c.fill();
    c.stroke();
    label(c, keys[i], x, y + 1, r * 1.12, '#ccedff');
  }
  if (count > 1) {
    c.strokeStyle = players[id] + '88';
    c.lineWidth = 1.6;
    c.strokeRect(1, 1, w - 2, h - 2);
  }
  return f;
}
function paintBurst(c: G, b: Flash, lite: boolean) {
  const { age: t, x, y, size: s, lane: i, g, angle: a } = b;
  if (t >= 0.47) return;
  const f = clamp(1 - t / 0.47);
  c.save();
  c.translate(x, y);
  c.rotate(a);
  c.globalAlpha = clamp(f * 1.6);
  for (let d = -1; d <= 1; d += 2) {
    c.save();
    c.translate(d * s * t * 0.82, d * s * (0.065 + 1.53 * t) + s * (2.88 * t * t - 0.82 * t));
    c.rotate(d * t * 1.8);
    c.beginPath();
    c.rect(-s, d === 1 ? 0 : -s, 2 * s, s);
    c.clip();
    c.rotate(-a);
    c.drawImage(gifts[i], -0.5 * s, -0.5 * s, s, s);
    c.rotate(a);
    line(c, -0.38 * s, 0, 0.38 * s, 0, '#fffbdc', s * 0.045);
    c.restore();
  }
  c.globalAlpha = f * f;
  const r = s * (0.23 + t * 2.4);
  ellipse(c, 0, 0, r, r, ink[i], s * 0.042 * f);
  if (t < 0.21) {
    c.globalAlpha = (1 - t / 0.21) * 0.74;
    ray(c, 0, 0, s * (1.3 + t * 1.9), s * 0.23, '#45ddff');
    c.globalAlpha = clamp((1 - t / 0.21) * 1.85);
    ray(c, 0, 0, s * (1.32 + t * 2.6), s * 0.072, 'white');
    ray(c, 0, 0, s * 0.095, s * 0.58, '#fffef3');
  }
  const n = lite ? 6 : 17;
  for (let j = 0; j < n; j++) {
    const h = j * 2.39996,
      dist = s * (0.18 + (0.7 + (j % 4) * 0.34) * (1 - f * f));
    c.globalAlpha = f;
    c.save();
    c.rotate(h);
    ray(
      c,
      dist,
      0,
      s * f * (j % 2 ? 0.14 : 0.058),
      s * 0.034,
      j % 3 === 0 ? '#fff9b4' : j % 3 === 1 ? 'white' : ink[i],
    );
    c.restore();
  }
  c.restore();
  c.save();
  c.globalAlpha = clamp(f * 2.6);
  const size = Math.max(14, Math.min(28, s * 0.216)) * (1 + 0.25 * clamp(1 - t / 0.113));
  label(c, marks[g], x, y - s * (0.62 + t * 0.74), size, colors[g], 'center', true);
  c.restore();
}
export class Stage {
  private c: G;
  fields: Field[] = [];
  private ratio = 1;
  private frame = 0;
  private last = 0;
  private origin = 0;
  private pausedAt = 0;
  private paused = false;
  private stopped = false;
  private pressed = new Map<number, Stroke>();
  private tails: Stroke[] = [];
  private readonly events = new AbortController();
  private swishAt = 0;
  private slow = 0;
  private lite = false;
  private resizeNeeded = false;
  private notes: Note[];
  private length: number;
  private lead: number;
  private beat: number;
  private countStep = 9;
  private nextReport = 0;
  private resumeAt = 0;
  private resumeSong = 0;
  private perfOrigin = 0;
  private syncAt = 0;
  constructor(
    private canvas: HTMLCanvasElement,
    public run: Run,
    private buf: AudioBuffer,
    private finish: (s: Stats[]) => void,
    private onPause: () => void,
    private report: (m: string, final: boolean) => void,
  ) {
    this.c = canvas.getContext('2d', { alpha: true })!;
    this.notes = chart(run.song, run.diff);
    this.length = lengthOf(run.song);
    this.beat = 60 / tracks[run.song].bpm;
    this.lead = [1.86, 1.53, 1.28][run.diff];
    this.lite = audio.prefs.lite;
    this.resize();
    const opt = { signal: this.events.signal };
    window.addEventListener('resize', () => (this.resizeNeeded = true), opt);
    canvas.addEventListener('pointerdown', this.down, opt);
    canvas.addEventListener('pointermove', this.move, opt);
    canvas.addEventListener('pointerup', this.up, opt);
    canvas.addEventListener('pointercancel', this.up, opt);
    window.addEventListener('keydown', this.key, opt);
    document.addEventListener('visibilitychange', this.visible, opt);
    window.addEventListener(
      'blur',
      () => {
        if (!this.run.online) this.onPause();
      },
      opt,
    );
    const pre = run.start !== undefined ? (run.start - performance.now()) / 1000 : 2.3;
    this.perfOrigin = performance.now() + pre * 1000;
    this.origin = audio.play(buf, -pre);
    this.frame = requestAnimationFrame(this.draw);
  }
  private resize() {
    const { clientWidth: w, clientHeight: h } = this.canvas;
    if (!w || !h) return;
    this.ratio = Math.min(
      this.lite ? 1.18 : 2,
      devicePixelRatio || 1,
      Math.sqrt((this.lite ? 1200000 : 2750000) / (w * h)),
    );
    this.canvas.width = Math.round(w * this.ratio);
    this.canvas.height = Math.round(h * this.ratio);
    this.c.setTransform(this.ratio, 0, 0, this.ratio, 0, 0);
    const { count, opposed, diff, online } = this.run;
    this.fields = split(w, h, count, opposed).map((z, i) =>
      field(
        z,
        this.fields[i]?.board || new Board(this.notes, diff),
        count === 1 ? solo : keyboard[i],
        this.ratio,
        i,
        count,
        online,
      ),
    );
    this.pressed.clear();
    this.tails.length = 0;
    this.resizeNeeded = false;
  }
  private time() {
    const ctx = audio.ctx;
    if (this.resumeAt > ctx.currentTime) return this.resumeSong;
    return (
      (this.run.online ? (performance.now() - this.perfOrigin) * 0.001 : ctx.currentTime - this.origin) -
      audio.prefs.offset * 0.001
    );
  }
  private visible = () => {
    if (document.hidden && !this.run.online) this.onPause();
    if (!document.hidden && this.run.online && !this.stopped) {
      void audio.unlock().then(() => {
        if (!this.stopped && this.time() < this.length)
          this.origin = audio.play(this.buf, (performance.now() - this.perfOrigin) / 1000);
      });
    }
  };
  private key = (e: KeyboardEvent) => {
    if (e.repeat || e.altKey || e.metaKey || e.ctrlKey || this.paused || this.stopped) return;
    if (e.code === 'Escape' || e.code === 'Space') {
      e.preventDefault();
      this.onPause();
      return;
    }
    if (this.resumeAt > audio.ctx.currentTime) return;
    const k = e.code.replace('Key', '');
    this.fields.forEach((f) => {
      const j = f.keys.indexOf(k);
      if (j < 0) return;
      e.preventDefault();
      this.check(f, j, this.time(), j % 2 ? -0.62 : 0.52);
    });
  };
  private coords(e: PointerEvent) {
    const rect = this.canvas.getBoundingClientRect();
    return { x: e.clientX - rect.left, y: e.clientY - rect.top, t: performance.now() };
  }
  private relative(p: Point, f: Field) {
    const z = f.zone;
    return { x: z.flip ? z.w - p.x + z.x : p.x - z.x, y: z.flip ? z.h - p.y + z.y : p.y - z.y, t: p.t };
  }
  private down = (e: PointerEvent) => {
    if (this.paused || this.stopped || this.resumeAt > audio.ctx.currentTime || e.button > 0) return;
    e.preventDefault();
    const pt = this.coords(e);
    const p = this.fields.findIndex(
      ({ zone: z }) => pt.x >= z.x && pt.x < z.x + z.w && pt.y >= z.y && pt.y < z.y + z.h,
    );
    if (p < 0) return;
    const f = this.fields[p],
      a = this.relative(pt, f);
    this.canvas.setPointerCapture(e.pointerId);
    const s = { p, tail: [a], last: a, down: a.t, turned: false };
    this.pressed.set(e.pointerId, s);
    this.tails.push(s);
    if (this.tails.length > 20) this.tails.shift();
    this.swipe(f, a, a, true);
  };
  private move = (e: PointerEvent) => {
    const s = this.pressed.get(e.pointerId);
    if (!s || this.paused) return;
    const f = this.fields[s.p],
      a = s.last,
      b = this.relative(this.coords(e), f);
    if (Math.hypot(b.x - a.x, b.y - a.y) < 2) return;
    if (!s.turned && b.t - s.down < 75) {
      for (const burst of f.bursts)
        if (burst.age < 0.074 && Math.hypot(a.x - burst.x, a.y - burst.y) < f.lane * 0.75)
          burst.angle = Math.atan2(b.y - a.y, b.x - a.x);
      s.turned = true;
    }
    if (b.t - this.swishAt > 148 && Math.hypot(b.x - a.x, b.y - a.y) > Math.max(5, b.t - a.t) * 0.75) {
      this.swishAt = b.t;
      audio.hit(6, s.p);
    }
    this.swipe(f, a, b, false);
    s.last = b;
    s.tail.push(b);
    if (s.tail.length > 30) s.tail.shift();
    if (!this.tails.includes(s)) this.tails.push(s);
  };
  private up = (e: PointerEvent) => {
    if (e.type === 'pointerup') this.move(e);
    this.pressed.delete(e.pointerId);
  };
  private swipe(f: Field, a: Point, b: Point, tap: boolean) {
    const t = this.time(),
      ang = tap ? -0.54 : Math.atan2(b.y - a.y, b.x - a.x);
    for (let lane = 0; lane < 4; lane++) {
      const x = f.zone.w / 2 + (lane - 1.5) * f.lane;
      const pad = distanceSq(x, f.line, a.x, a.y, b.x, b.y) < (0.49 * f.lane) ** 2;
      const keyZone = tap && b.y >= f.line && b.y < f.zone.h && Math.abs(b.x - x) < f.lane * 0.5;
      if (tap && !keyZone && !pad && Math.abs(x - b.x) > 0.59 * f.lane) continue;
      this.check(
        f,
        lane,
        t,
        ang,
        (n) => {
          const p = this.point(f, n, t);
          return (
            keyZone ||
            pad ||
            distanceSq(p.x, p.y, a.x, a.y, b.x, b.y) <
              Math.pow(Math.max(p.size * 0.55, f.lane * 0.38), 2)
          );
        },
        pad || keyZone,
      );
    }
  }
  private point(f: Field, n: Note, t: number) {
    const p = clamp(1 + (t - n.t) / this.lead, 1.32);
    return geometry(f, p * (0.58 + 0.42 * p), n.lane);
  }
  private check(
    f: Field,
    lane: number,
    t: number,
    angle: number,
    accept: (n: Note) => boolean = () => true,
    hint = true,
  ) {
    if (hint) f.hints[lane] = 0.128;
    f.board.expire(t, () => {
      f.lastMiss = t;
    });
    const cut = f.board.cut(t, lane, accept);
    if (cut) {
      const { note, g } = cut,
        pos = this.point(f, note, t);
      f.bursts.push({ ...pos, angle, lane, age: 0, g, delta: t - note.t });
      f.shake = audio.prefs.motion ? (g === 3 ? 1 : 0.57) : 0;
      audio.hit(g, lane + Math.min(5, Math.floor(f.board.stats.combo / 10)));
      if (f.board.stats.combo > 0 && f.board.stats.combo % 10 === 0) {
        audio.hit(5, 1, 0.045);
        audio.hit(5, 13, 0.107);
      }
    }
  }
  private draw = (now: number) => {
    if (this.paused || this.stopped) return;
    const d = this.last ? now - this.last : 16;
    this.last = now;
    if (!this.lite && d > 24 && d < 120) this.slow++;
    else this.slow = Math.max(0, this.slow - 0.19);
    if (this.slow > 20 && !this.lite) {
      this.lite = true;
      this.resizeNeeded = true;
    }
    if (this.resizeNeeded) this.resize();
    const t = this.time(),
      c = this.c,
      res = this.resumeAt - audio.ctx.currentTime;
    if (this.run.online && now > this.syncAt) {
      this.syncAt = now + 2500;
      const pos = (performance.now() - this.perfOrigin) / 1000;
      if (
        pos < this.length &&
        audio.ctx.state === 'running' &&
        Math.abs(audio.ctx.currentTime - this.origin - pos) > 0.095
      )
        this.origin = audio.play(this.buf, pos);
    }
    if (this.run.online && now > this.nextReport && t >= 0) {
      this.nextReport = now + 430;
      this.report(this.fields[0]?.board.marks || '', false);
    }
    const n = res > 0 ? Math.ceil(res / 0.5) : t < 0 ? Math.min(3, Math.ceil(-t / 0.66)) : 0;
    if (this.countStep !== n) {
      if (t < 0.22 || res > 0) audio.hit(n ? 4 : 5);
      this.countStep = n;
    }
    c.clearRect(0, 0, this.canvas.clientWidth, this.canvas.clientHeight);
    for (let i = 0; i < this.fields.length; i++) {
      const f = this.fields[i],
        z = f.zone;
      f.board.expire(t, () => {
        f.lastMiss = t;
      });
      c.save();
      c.translate(z.x, z.y);
      if (z.flip) {
        c.translate(z.w, z.h);
        c.rotate(pi);
      }
      c.beginPath();
      c.rect(0, 0, z.w, z.h);
      c.clip();
      this.paint(f, i, t, Math.min(0.08, d / 1000), n, res > 0);
      c.restore();
    }
    for (let i = this.tails.length - 1; i >= 0; i--)
      if (now - this.tails[i].last.t > 125) this.tails.splice(i, 1);
    if (t >= this.length + 0.12 && this.fields.length) {
      const result = this.fields.map((f) => f.board.stats);
      if (this.run.online) this.report(this.fields[0].board.marks, true);
      this.stop();
      this.finish(result);
      return;
    }
    this.frame = requestAnimationFrame(this.draw);
  };
  private paint(f: Field, id: number, t: number, dt: number, n: number, resuming: boolean) {
    const c = this.c,
      { w, h } = f.zone,
      unit = Math.min(w, h),
      single = this.run.count === 1,
      online = this.run.online;
    const type = Math.max(13, Math.min(22, unit * 0.039));
    const phase = t / this.beat - Math.floor(t / this.beat),
      pulse = (1 - phase) ** 3;
    const x = w / 2,
      l = f.lane,
      y = f.line;
    c.drawImage(f.floor, 0, 0, w, h);
    c.save();
    if (f.shake > 0) {
      c.translate(2.5 * f.shake * Math.sin(t * 210), 3.4 * f.shake * Math.cos(t * 155));
      f.shake = clamp(f.shake - dt * 10);
    }
    for (let j = 0; j < 6; j++) {
      const p = 1 - ((j + 1 - phase) * this.beat) / this.lead;
      if (p < 0) break;
      const z = p * (0.58 + 0.42 * p),
        a = geometry(f, z, -0.5),
        b = geometry(f, z, 3.5);
      c.globalAlpha = clamp(z * 0.3);
      line(c, a.x, a.y, b.x, b.y, '#85d9ff', 1.5);
    }
    c.globalAlpha = 1;
    for (let i = 0; i < 4; i++) {
      const k = x + (i - 1.5) * l;
      f.hints[i] = Math.max(0, f.hints[i] - dt);
      if (f.hints[i] > 0) {
        c.globalAlpha = f.hints[i] * 3.5;
        ellipse(c, k, y, l * 0.46, l * 0.26, ink[i]);
        c.globalAlpha = 1;
        line(c, k - l * 0.32, y + l * 0.19, k + l * 0.32, y - l * 0.19, 'white', 2);
      }
      c.globalAlpha = 0.23 + pulse * 0.53;
      ellipse(c, k, y, l * (0.44 + 0.033 * pulse), l * (0.235 + 0.033 * pulse), 'white', 1.7);
    }
    c.globalAlpha = 1;
    const board = f.board;
    let to = board.head;
    while (to < this.notes.length && this.notes[to].t < t + this.lead) to++;
    for (let i = to - 1; i >= board.head; i--) {
      if (board.grades[i] >= 0) continue;
      const o = this.notes[i],
        p = this.point(f, o, t),
        d = o.t - t;
      c.globalAlpha = clamp((this.lead - d) * 6);
      if (i > 0 && this.notes[i - 1].t === o.t && board.grades[i - 1] < 0) {
        const b = this.point(f, this.notes[i - 1], t);
        line(c, p.x, p.y, b.x, p.y, '#ffd65a', 6);
        line(c, p.x, p.y, b.x, p.y, '#fff', 2);
      }
      const size = p.size;
      ellipse(c, p.x, p.y + 0.36 * size, 0.41 * size, 0.1 * size, '#01092973');
      if (d < 0.23) {
        const r = (0.48 + Math.abs(d) * 0.52) * size;
        ellipse(c, p.x, p.y, r, r, '#effeff', Math.min(3, 0.03 * size));
      }
      c.drawImage(gifts[o.lane], p.x - size / 2, p.y - size / 2, size, size);
    }
    c.globalAlpha = 1;
    for (let i = f.bursts.length - 1; i >= 0; i--) {
      const b = f.bursts[i];
      paintBurst(c, b, this.lite);
      b.age += dt;
      if (b.age >= 0.47) f.bursts.splice(i, 1);
    }
    for (const stroke of this.tails)
      if (stroke.p === id) {
        const a = stroke.tail;
        for (let i = 1; i < a.length; i++) {
          const f1 = clamp(1 - (this.last - a[i].t) / 111);
          if (!f1) continue;
          c.lineCap = 'round';
          c.globalAlpha = f1 * 0.63;
          line(c, a[i - 1].x, a[i - 1].y, a[i].x, a[i].y, players[id], f1 * 13);
          c.globalAlpha = f1;
          line(c, a[i - 1].x, a[i - 1].y, a[i].x, a[i].y, '#fff', f1 * 5);
        }
      }
    c.globalAlpha = 1;
    c.restore();
    const s = board.stats;
    const side = single ? Math.min(w * 0.055, 30) : Math.min(Math.max(25, w * 0.055), 30);
    const yy = online ? Math.max(h < 545 ? 43 : 67, h * 0.12) : Math.max(19, h * 0.06);
    const who = single ? tracks[this.run.song].name : 'P' + (id + 1);
    label(
      c,
      who,
      side,
      yy,
      type * (single ? 1 : 1.18),
      single ? '#e3fbff' : players[id],
      'left',
      !single,
    );
    if (single && h > 390)
      label(c, levels[this.run.diff], side, yy + type * 2.12, type * 0.86, '#8edfff', 'left');
    label(c, num.format(s.score), w - side, yy, Math.max(17, type * 1.32), 'white', 'right', true);
    const radius = Math.min(3, h * 0.007);
    line(c, side, yy + type * 1.1, w - side, yy + type * 1.1, '#91c9ff42', radius);
    line(
      c,
      side,
      yy + type * 1.1,
      side + (w - side * 2) * clamp(t / this.length),
      yy + type * 1.1,
      '#61fbff',
      radius,
    );
    const cy = online ? 0.31 * h : 0.246 * h;
    if (t - f.lastMiss < 0.27) label(c, 'MISS', x, cy, type * 1.4, colors[0], 'center', true);
    else if (s.combo >= 2) {
      const high = s.combo >= 20;
      label(
        c,
        String(s.combo),
        x,
        cy,
        type * (single ? 2.18 : 1.67) * (1 + f.shake * 0.13),
        high ? '#ffe272' : 'white',
        'center',
        true,
      );
      label(
        c,
        'COMBO',
        x,
        cy + type * (single ? 1.53 : 1.24),
        Math.max(11, type * 0.78),
        high ? '#ffed8c' : '#91edff',
        'center',
        true,
      );
    }
    if (n > 0 || t < 0.37) {
      const cy = h * 0.416;
      label(
        c,
        n ? String(n) : 'START',
        x,
        cy,
        unit * (n ? 0.216 : 0.132),
        n ? '#fff' : '#6ffffc',
        'center',
        true,
      );
      if (single && !resuming && t < -0.05)
        label(c, '빛나는 선에서 스와이프', x, y - 0.74 * l, type, '#fff');
    }
  }
  pause() {
    if (this.paused || this.stopped || this.run.online) return;
    this.pausedAt = this.time();
    this.paused = true;
    cancelAnimationFrame(this.frame);
    this.pressed.clear();
    this.tails.length = 0;
    audio.stop();
  }
  resume() {
    if (!this.paused || this.stopped) return;
    this.paused = false;
    this.last = 0;
    const t = this.pausedAt;
    this.resumeSong = t;
    const wait = t < 0 ? 0 : 1.5;
    this.resumeAt = audio.ctx.currentTime + wait;
    this.origin = audio.play(this.buf, t + audio.prefs.offset * 0.001 - wait);
    this.countStep = 9;
    this.frame = requestAnimationFrame(this.draw);
  }
  stop() {
    if (this.stopped) return;
    this.stopped = true;
    this.events.abort();
    cancelAnimationFrame(this.frame);
    audio.stop();
    this.c.clearRect(0, 0, this.canvas.clientWidth, this.canvas.clientHeight);
  }
}
