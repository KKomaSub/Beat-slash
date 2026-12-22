import { Board, type Impact } from './board';
import { Scene } from './paint';
import { layout, buttonAt } from './geometry';
import { keys, solo, split, localPoint, panelAt, kinds, type Zone } from './controls';
import { type Stats, type Lobby, type Input, eliminated } from './rules';
import { audio } from './sound';
export type Run = {
  theme: number;
  diff: number;
  count: number;
  opposed: boolean;
  online: boolean;
  start?: number;
};
export class Stage {
  private boards: Board[] = [];
  private c: CanvasRenderingContext2D;
  private scene!: Scene;
  private zones: Zone[] = [];
  private start: number;
  private pauseAt = 0;
  private endAt = 0;
  private frozen: boolean[] = [];
  private lastFrame = 0;
  private slow = 0;
  private raf = 0;
  private budget = false;
  private lobby?: Lobby;
  private abort = new AbortController();
  private finished = false;
  private whoosh = -1;
  private lastSeen = '';
  private rect!: DOMRect;
  private resolution = 1;
  private box: ResizeObserver;
  constructor(
    private el: HTMLCanvasElement,
    public run: Run,
    private finish: (l: Stats[]) => void,
    private menu: () => void,
    private report: (v: Input) => void,
  ) {
    this.c = el.getContext('2d', { alpha: true })!;
    this.start = run.start ?? performance.now() + 1950;
    for (let i = 0; i < run.count; i++) this.boards.push(new Board(run.diff, (v) => this.impact(v, i)));
    const options = { signal: this.abort.signal };
    this.box = new ResizeObserver(() => this.resize());
    this.box.observe(el);
    window.addEventListener('resize', this.resize, options);
    window.addEventListener('keydown', this.keyboard, options);
    el.addEventListener('pointerdown', this.press, options);
    el.addEventListener('contextmenu', (e) => e.preventDefault(), options);
    document.addEventListener(
      'visibilitychange',
      () => {
        if (!this.run.online && document.hidden && !this.pauseAt && !this.endAt) this.menu();
      },
      options,
    );
    this.resize();
    this.raf = requestAnimationFrame(this.frame);
  }
  private impact({ command, grade }: Impact, i: number) {
    if (this.run.online) this.report(command);
    const s = this.boards[i].stats;
    if (!s.hearts) audio.play('death');
    else
      audio.play(
        grade === 'early' || grade === 'miss' ? 'hurt' : grade === 'good' ? 'slash' : grade,
        1 + Math.min(12, s.combo) * 0.014,
      );
    if (s.n % 10 === 0 && s.hearts && grade !== 'miss' && grade !== 'early') audio.play('wave');
    audio.vibration(
      !s.hearts
        ? 75
        : grade === 'early' || grade === 'miss'
          ? 42
          : grade === 'perfect'
            ? 19
            : grade === 'bolt'
              ? 34
              : 9,
    );
  }
  sync(l: Lobby) {
    this.lobby = l;
    const p = l.players.find((v) => v.id === l.me);
    const mine = this.boards[0].stats;
    // Keep speculative local hits until the server catches up. Replace an
    // expired client timeline after a tab resumes or the room reconnects.
    if (p && (p.n >= mine.n || l.finished || !p.hearts)) Object.assign(mine, p);
  }
  private resize = () => {
    if (this.finished) return;
    const rect = this.el.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const { width: w, height: h } = (this.rect = rect);
    this.frozen.length = 0;
    const lite = this.budget || audio.prefs.lite;
    const ratio = (this.resolution = Math.min(
      window.devicePixelRatio || 1,
      lite ? 1.1 : 2,
      Math.sqrt((lite ? 1100000 : 2350000) / (w * h)),
    ));
    this.el.width = Math.ceil(w * ratio);
    this.el.height = Math.ceil(h * ratio);
    this.zones = split(w, h, this.run.count, this.run.opposed);
    const z = this.zones[0];
    this.scene = new Scene(layout(z.w, z.h), this.run.theme, ratio);
    if (this.pauseAt) this.paint(this.pauseAt - this.start);
  };
  private press = (e: PointerEvent) => {
    if (e.button !== 0 || this.pauseAt || this.finished || !this.rect) return;
    e.preventDefault();
    const x = e.clientX - this.rect.left,
      y = e.clientY - this.rect.top;
    const i = panelAt(this.zones, x, y);
    if (i < 0) return;
    const pt = localPoint(this.zones[i], x, y);
    this.input(i, buttonAt(this.scene.m, pt.x, pt.y), e.timeStamp);
  };
  private keyboard = (e: KeyboardEvent) => {
    if (e.repeat || this.pauseAt || this.finished) return;
    if (e.code === 'Escape') {
      this.menu();
      return;
    }
    if (e.altKey || e.ctrlKey || e.metaKey || document.querySelector('[role=dialog]')) return;
    const k = e.code.replace(/^Key/, '');
    for (let i = 0; i < this.run.count; i++) {
      const idx = (this.run.count === 1 ? solo : keys[i]).indexOf(k);
      if (idx >= 0) {
        e.preventDefault();
        this.input(i, idx, e.timeStamp);
        break;
      }
    }
  };
  private input(i: number, idx: number, stamp: number) {
    const now = performance.now();
    const t = Math.round((stamp > 0 && stamp <= now && now - stamp < 90 ? stamp : now) - this.start);
    if (t < 0 || this.endAt || !this.boards[i].stats.hearts) return;
    const g = this.boards[i].act(t, kinds[idx]);
    if (!g && idx > 0) audio.play('ui', 0.68);
  }
  private frame = (now: number) => {
    if (this.finished || this.pauseAt) return;
    if (!this.budget && !audio.prefs.lite && this.lastFrame) {
      const dt = now - this.lastFrame;
      this.slow = Math.max(0, this.slow + (dt > 25 && dt < 140 ? 1 : -0.33));
      if (this.slow > 19) {
        this.budget = true;
        this.resize();
      }
    }
    this.lastFrame = now;
    const t = Math.round(now - this.start);
    for (const b of this.boards) b.tick(t);
    const s = this.boards[0].stats;
    if (s.hearts && s.n !== this.whoosh && t >= s.due - 435 && t < s.due) {
      this.whoosh = s.n;
      audio.play('fall', s.n % 10 === 8 ? 0.66 : 1);
    }
    const done = this.run.online ? this.lobby?.finished : this.boards.every((v) => v.stats.hearts === 0);
    if (done && !this.endAt) this.endAt = now + 680;
    if (!done) this.endAt = 0;
    if (this.endAt && now >= this.endAt) {
      this.stop();
      this.finish(this.boards.map((b) => ({ ...b.stats })));
      return;
    }
    if (this.scene) this.paint(t);
    this.raf = requestAnimationFrame(this.frame);
  };
  private paint(t: number) {
    const c = this.c,
      r = this.resolution;
    c.resetTransform();
    c.scale(r, r);
    const single = this.run.count === 1;
    for (let i = 0; i < this.zones.length; i++) {
      if (this.frozen[i]) continue;
      const z = this.zones[i];
      c.clearRect(z.x, z.y, z.w, z.h);
      c.save();
      c.translate(z.x, z.y);
      if (z.flip) {
        c.translate(z.w, z.h);
        c.rotate(Math.PI);
      }
      c.beginPath();
      c.rect(0, 0, z.w, z.h);
      c.clip();
      let s = this.boards[i].stats,
        watch = '';
      if (!s.hearts && this.lobby && !this.lobby.finished && t - s.death > 550) {
        const p = this.lobby.players.find((v) => v.id !== this.lobby!.me && !eliminated(v));
        if (p) {
          watch = p.name;
          s = p;
          const next = p.id + ':' + p.n;
          if (next !== this.lastSeen && this.lastSeen && t - p.last < 350)
            audio.play(p.grade === 'miss' || p.grade === 'early' ? 'hurt' : 'slash');
          this.lastSeen = next;
        }
      }
      this.scene.draw(
        c,
        s,
        t,
        this.run.diff,
        this.budget || audio.prefs.lite,
        audio.prefs.motion,
        i,
        single,
        this.run.online,
        watch,
      );
      if (!single) {
        if (!s.hearts && t - s.death > 560) this.frozen[i] = true;
        c.strokeStyle = '#80cfffaf';
        c.lineWidth = 3;
        c.strokeRect(0, 0, z.w, z.h);
      }
      c.restore();
    }
  }
  pause() {
    if (this.run.online || this.pauseAt) return;
    this.pauseAt = performance.now();
    cancelAnimationFrame(this.raf);
  }
  resume() {
    if (!this.pauseAt || this.finished) return;
    const delay = performance.now() - this.pauseAt;
    this.start += delay;
    if (this.endAt) this.endAt += delay;
    this.pauseAt = 0;
    this.lastFrame = 0;
    this.raf = requestAnimationFrame(this.frame);
  }
  stop() {
    this.finished = true;
    cancelAnimationFrame(this.raf);
    this.box.disconnect();
    this.abort.abort();
    this.c.resetTransform();
    this.c.clearRect(0, 0, this.el.width, this.el.height);
  }
}
