import type { Lobby } from './rules';
export class Online {
  private key = crypto.randomUUID();
  private ws?: WebSocket;
  private stopped = false;
  private tries = 0;
  private timeout = 0;
  private keep = 0;
  private delta = 0;
  private latency = Infinity;
  private sent = '';
  private final = false;
  state?: Lobby;
  constructor(
    private nick: string,
    private code: string,
    private song: number,
    private diff: number,
    private update: (l: Lobby) => void,
    private error: (message: string, fatal: boolean) => void,
    private recovering: (active: boolean) => void,
  ) {
    this.connect();
  }
  private connect() {
    if (this.stopped) return;
    const ws = (this.ws = new WebSocket(
      (location.protocol === 'https:' ? 'wss://' : 'ws://') +
        location.host +
        '/connect?' +
        (this.code ? 'room=' + this.code : 'new'),
    ));
    this.timeout = window.setTimeout(() => ws.close(), 6200);
    const ping = () => this.send('clock', { t: performance.now() });
    ws.onopen = () => {
      clearTimeout(this.timeout);
      this.send('enter', { key: this.key, name: this.nick, song: this.song, diff: this.diff });
      ping();
      window.setTimeout(ping, 220);
      window.setTimeout(ping, 580);
      this.keep = window.setInterval(ping, 7200);
    };
    ws.onmessage = (e) => {
      if (this.stopped || this.ws !== ws) return;
      const m = JSON.parse(e.data);
      if (m.error) {
        if (m.fatal) this.close();
        this.error(m.error, m.fatal);
        return;
      }
      if (m.t !== undefined) {
        const now = performance.now(),
          rtt = now - m.t;
        if (rtt < this.latency) {
          this.latency = rtt;
          this.delta = m.now - now + rtt / 2;
        }
        return;
      }
      if (!m.code) return;
      if (this.latency === Infinity) this.delta = m.now - performance.now();
      const returned = this.tries > 0;
      if (returned) this.recovering(false);
      this.tries = 0;
      if (this.state && m.round !== this.state.round) {
        this.sent = '';
        this.final = false;
      }
      this.state = m;
      this.code = m.code;
      if (returned && m.start && (this.sent || this.final))
        this.send('play', { marks: this.sent, final: this.final });
      this.update(m);
    };
    ws.onerror = () => {};
    ws.onclose = (e) => {
      clearTimeout(this.timeout);
      clearInterval(this.keep);
      if (this.stopped) return;
      if (e.code < 4000 && this.tries < 4 && this.state) {
        this.recovering(true);
        this.tries++;
        this.timeout = window.setTimeout(() => this.connect(), 300 * this.tries);
      } else {
        this.close();
        this.error('연결이 끊겼습니다. 다시 입장하세요', true);
      }
    };
  }
  get start() {
    return this.state!.start - this.delta;
  }
  send(op: string, data: Record<string, unknown> = {}) {
    if (this.ws?.readyState === 1 && !this.stopped)
      this.ws.send(JSON.stringify({ op, ...data, round: this.state?.round }));
  }
  report(marks: string, final: boolean) {
    if (marks === this.sent && this.final === final) return;
    this.sent = marks;
    this.final = final;
    this.send('play', { marks, final });
  }
  close() {
    this.send('leave');
    this.stopped = true;
    clearTimeout(this.timeout);
    clearInterval(this.keep);
    this.ws?.close();
  }
}
