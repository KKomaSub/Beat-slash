import { tracks } from './rules';
export type Options = {
  music: number;
  fx: number;
  mute: boolean;
  vibrate: boolean;
  motion: boolean;
  lite: boolean;
  offset: number;
};
export const defaults: Options = {
  music: 72,
  fx: 73,
  mute: false,
  vibrate: true,
  motion: true,
  lite: false,
  offset: 0,
};
const clamp = (v: number) => Math.max(0, Math.min(100, v));
class Sound {
  ctx!: AudioContext;
  music!: GainNode;
  fx!: GainNode;
  song?: AudioBuffer;
  index = -1;
  task?: Promise<AudioBuffer>;
  loading = -1;
  private playing?: AudioBufferSourceNode;
  private clips: AudioBuffer[] = [];
  private recent = 0;
  prefs = defaults;
  async unlock() {
    if (!this.ctx) {
      this.ctx = new AudioContext({ latencyHint: 'interactive' });
      this.music = this.ctx.createGain();
      this.fx = this.ctx.createGain();
      this.music.connect(this.ctx.destination);
      this.fx.connect(this.ctx.destination);
      this.set(this.prefs);
      for (let v = 0; v < 7; v++) this.clips.push(this.create(v));
    }
    if (this.ctx.state !== 'running') await this.ctx.resume();
  }
  set(options: Options) {
    this.prefs = options;
    if (!this.ctx) return;
    this.music.gain.setTargetAtTime(
      options.mute ? 0 : clamp(options.music) / 128,
      this.ctx.currentTime,
      0.008,
    );
    this.fx.gain.setTargetAtTime(
      options.mute ? 0 : clamp(options.fx) / 115,
      this.ctx.currentTime,
      0.008,
    );
  }
  async load(song: number) {
    if (!this.ctx) await this.unlock();
    if (this.index === song && this.song) return this.song;
    if (this.loading === song && this.task) return this.task;
    const task = fetch('/audio/' + tracks[song].file + '.mp3', { cache: 'force-cache' })
      .then((r) => {
        if (!r.ok) throw Error('audio');
        return r.arrayBuffer();
      })
      .then((b) => this.ctx.decodeAudioData(b));
    this.loading = song;
    this.task = task;
    try {
      const buf = await task;
      if (this.task === task) {
        this.song = buf;
        this.index = song;
      }
      return buf;
    } finally {
      if (this.task === task) this.loading = -1;
    }
  }
  private create(kind: number) {
    const len = kind === 4 ? 0.09 : kind === 5 ? 0.15 : 0.27;
    const s = this.ctx.sampleRate,
      b = this.ctx.createBuffer(1, Math.floor(s * len), s),
      ch = b.getChannelData(0);
    let last = 0;
    for (let i = 0; i < ch.length; i++) {
      const t = i / s,
        twopi = 2 * Math.PI,
        noise = 2 * Math.random() - 1;
      const high = noise - last;
      last = 0.75 * last + 0.25 * noise;
      if (kind <= 3) {
        const thud =
          0.5 * Math.sin(twopi * (83 * t + 2.2 * (1 - Math.exp(-85 * t)))) * Math.exp(-32 * t);
        const slash = high * (0.16 + 0.2 * Math.sin(20 * t)) * Math.exp(-23 * t);
        const ring =
          0.17 * Math.sin(1046 * twopi * t + 0.63 * Math.sin(2092 * twopi * t)) * Math.exp(-17 * t) +
          0.08 * Math.sin(1568 * twopi * t) * Math.exp(-14 * t);
        ch[i] =
          (kind
            ? slash + thud + (kind / 3) * ring
            : (0.35 * Math.sin(twopi * (165 * t - 188 * t * t)) + slash) * Math.exp(-17 * t)) *
          (1 - Math.exp(-2100 * t));
      } else if (kind === 6) ch[i] = high * 0.092 * Math.sin((Math.PI * t) / len) ** 2;
      else
        ch[i] =
          0.29 *
          Math.sin(twopi * t * (kind === 4 ? 820 : 1318)) *
          (1 - Math.exp(-1200 * t)) *
          Math.exp(-35 * t);
    }
    return b;
  }
  hit(g: number, lane = 0, when = 0) {
    if (!this.ctx) return;
    const s = this.ctx.createBufferSource(),
      now = this.ctx.currentTime;
    s.buffer = this.clips[g];
    s.playbackRate.value = (g === 6 ? 0.9 : 1) + lane * 0.028;
    const vol = this.ctx.createGain();
    vol.gain.value = g <= 3 && now - this.recent < 0.04 ? 0.41 : 0.79;
    s.connect(vol);
    vol.connect(this.fx);
    s.start(now + when);
    if (g <= 3) this.recent = now;
    if (
      g > 0 &&
      g <= 3 &&
      this.prefs.vibrate &&
      'vibrate' in navigator &&
      performance.now() - this.lastVibe > 55
    ) {
      navigator.vibrate(g === 3 ? 15 : 9);
      this.lastVibe = performance.now();
    }
  }
  lastVibe = 0;
  get latency() {
    return Math.min(0.3, this.ctx.outputLatency || 0);
  }
  stop() {
    if (this.playing) {
      this.playing.onended = null;
      try {
        this.playing.stop();
      } catch {}
      this.playing = undefined;
    }
  }
  play(buf: AudioBuffer, position: number, duration?: number, onend?: () => void) {
    this.stop();
    const s = this.ctx.createBufferSource();
    s.buffer = buf;
    s.connect(this.music);
    const contextTime = this.ctx.currentTime;
    const start = contextTime - position - this.latency;
    s.start(Math.max(contextTime, start), Math.max(0, contextTime - start), duration);
    s.onended = onend || null;
    this.playing = s;
    return start + this.latency;
  }
}
export const audio = new Sound();
export let gifts: HTMLImageElement[] = [];
export async function initGifts() {
  if (gifts.length === 4 && gifts.every((g) => g.complete && g.naturalWidth)) return;
  const a = Array.from({ length: 4 }, (_, i) => {
    const g = new Image();
    g.src = '/art/gift' + i + '.webp';
    return g;
  });
  await Promise.all(a.map((g) => g.decode()));
  gifts = a;
}
