export type Options = { fx: number; mute: boolean; vibrate: boolean; motion: boolean; lite: boolean };
export const defaults: Options = { fx: 80, mute: false, vibrate: true, motion: true, lite: false };
type FX = 'slash' | 'perfect' | 'hurt' | 'fall' | 'shield' | 'bolt' | 'ui' | 'death' | 'wave';
const TAU = 2 * Math.PI;
class Sound {
  private ctx?: AudioContext;
  private master?: GainNode;
  private clips = new Map<FX, AudioBuffer>();
  private recent = -1;
  private lastVibe = 0;
  prefs = defaults;
  unlock() {
    try {
      if (!this.ctx) {
        const AC = window.AudioContext;
        if (!AC) return;
        const c = (this.ctx = new AC({ latencyHint: 'interactive' }));
        this.master = c.createGain();
        this.master.connect(c.destination);
        this.set(this.prefs);
        for (const key of [
          'slash',
          'perfect',
          'hurt',
          'shield',
          'bolt',
          'ui',
          'wave',
          'death',
          'fall',
        ] as FX[]) {
          this.clips.set(key, this.synthesize(c, key));
        }
      }
      if (this.ctx.state === 'suspended') void this.ctx.resume().catch(() => {});
    } catch {} // Controls and gameplay continue if audio output is unavailable.
  }
  set(o: Options) {
    this.prefs = o;
    if (this.master && this.ctx)
      this.master.gain.setTargetAtTime(o.mute ? 0 : o.fx / 114, this.ctx.currentTime, 0.008);
  }
  private synthesize(c: AudioContext, key: FX) {
    const len = {
      ui: 0.074,
      bolt: 0.55,
      shield: 0.38,
      death: 0.66,
      slash: 0.26,
      perfect: 0.34,
      fall: 0.18,
      wave: 0.38,
      hurt: 0.32,
    }[key];
    const b = c.createBuffer(1, Math.round(c.sampleRate * len), c.sampleRate),
      out = b.getChannelData(0);
    let z = 0;
    for (let i = 0; i < out.length; i++) {
      const t = i / c.sampleRate,
        p = t / len,
        x = Math.random() * 2 - 1;
      const high = x - z;
      z += 0.21 * high;
      const thud = Math.sin(TAU * (74 * t + 2.83 * (1 - Math.exp(-70 * t)))) * Math.exp(-24 * t);
      const ring = (f: number) =>
        Math.sin(TAU * f * t + 0.54 * Math.sin(TAU * 2.01 * f * t)) * Math.exp(-12 * t);
      const hiss = high * (0.35 + Math.sin(Math.PI * Math.min(1, p * 3))) * Math.exp(-17 * t);
      let v = 0;
      switch (key) {
        case 'slash':
        case 'perfect':
          v =
            0.64 * thud + 0.45 * hiss + 0.17 * ring(1610) + (key === 'perfect' ? 0.21 * ring(2450) : 0);
          break;
        case 'hurt':
          v = (0.53 * Math.sin(TAU * (186 * t - 239 * t * t)) + 0.3 * z) * Math.exp(-9 * t) + 0.4 * thud;
          break;
        case 'death':
          v = (0.38 * Math.sin(TAU * (175 * t - 111 * t * t)) + 0.36 * z) * Math.exp(-3 * t);
          break;
        case 'shield':
          v = 0.37 * ring(740) + 0.22 * ring(1480) + 0.4 * thud;
          break;
        case 'bolt':
          v = (0.6 * z + 0.16 * x) * Math.exp(-4 * t) + 0.6 * thud + 0.2 * ring(3010);
          break;
        case 'fall':
          v = (0.25 * z + 0.06 * x) * Math.sin(Math.PI * p);
          break;
        case 'wave':
          v = 0.18 * ring(520) + 0.18 * ring(1040) + 0.23 * thud;
          break;
        case 'ui':
          v = 0.19 * Math.sin(t * TAU * 850) * Math.exp(-44 * t);
          break;
      }
      out[i] = v * Math.min(1, t * 950, (len - t) * 85);
    }
    return b;
  }
  play(key: FX, pitch = 1) {
    const c = this.ctx;
    if (!c || !this.master || this.prefs.mute || !this.prefs.fx) return;
    const src = c.createBufferSource(),
      v = c.createGain();
    src.buffer = this.clips.get(key) ?? null;
    src.playbackRate.value = pitch;
    v.gain.value = c.currentTime - this.recent < 0.037 ? 0.29 : 0.92;
    src.connect(v);
    v.connect(this.master);
    src.start();
    if (key !== 'ui') this.recent = c.currentTime;
  }
  vibration(ms: number) {
    if (!this.prefs.vibrate || !navigator.vibrate || performance.now() - this.lastVibe < 55) return;
    try {
      navigator.vibrate(ms);
      this.lastVibe = performance.now();
    } catch {}
  }
}
export const audio = new Sound();
export const art = { hero: null as HTMLImageElement | null, monsters: [] as HTMLImageElement[] };
const requests = new Map<string, Promise<HTMLImageElement>>();
function load(name: string) {
  let p = requests.get(name);
  if (!p) {
    const img = new Image();
    img.src = '/art/' + name + '.webp';
    p = img
      .decode()
      .then(() => img)
      .catch((e) => {
        requests.delete(name);
        throw e;
      });
    requests.set(name, p);
  }
  return p;
}
export async function initArt(theme: number) {
  const [hero, monster] = await Promise.all([load('knight'), load('slime' + theme)]);
  art.hero = hero;
  art.monsters[theme] = monster;
}
