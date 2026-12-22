import { test } from 'node:test';
import assert from 'node:assert/strict';
import { initial, gap } from '../app/rules';
import { Miniflare } from 'miniflare';
const later = (t: number) => new Promise((resolve) => setTimeout(resolve, t));
test(
  'Four real sockets, host control, reconnect, forged score rejection and disconnect',
  { timeout: 26000 },
  async () => {
    const mf = new Miniflare({
      modules: true,
      scriptPath: 'dist/worker.js',
      compatibilityDate: '2026-05-15',
      durableObjects: { ROOMS: { className: 'BeatRoom', useSQLite: true } },
    });
    async function join(code = '', key = crypto.randomUUID()) {
      const r = await mf.dispatchFetch('https://beat.local/connect?' + (code ? 'room=' + code : 'new'), {
        headers: { Upgrade: 'websocket', Origin: 'https://beat.local' },
      });
      assert.equal(r.status, 101);
      const ws = r.webSocket!;
      ws.accept();
      const messages: any[] = [];
      ws.addEventListener('message', (e) => messages.push(JSON.parse(String(e.data))));
      const send = (op: string, fields = {}) => ws.send(JSON.stringify({ op, round: 1, ...fields }));
      const wait = async (pred: (x: any) => boolean) => {
        for (let i = 0; i < 650; i++) {
          const x = messages.find(pred);
          if (x) return x;
          await later(10);
        }
        throw Error('timeout ' + JSON.stringify(messages.at(-1)));
      };
      send('enter', { name: '테스트', key, diff: 2, v: 2 });
      return { ws, send, wait, key, messages, first: await wait(() => true) };
    }
    try {
      const a = await join();
      const { code } = a.first;
      assert.match(code, /^\d{6}$/);
      assert(!JSON.stringify(a.first).includes(a.key));
      const [b, c, d] = await Promise.all([join(code), join(code), join(code)]);
      const room = await a.wait((r) => r.players?.length === 4);
      assert.equal(new Set(room.players.map((p: any) => p.name)).size, 4);
      const e = await join(code);
      assert(e.first.error);
      b.send('start');
      a.send('start');
      await a.wait((r) => r.error);
      for (const u of [a, b, c, d]) u.send('ready', { value: true });
      await a.wait((r) => r.players?.length === 4 && r.players.every((p: any) => p.ready));
      a.send('start');
      const begins = await Promise.all([a, b, c, d].map((u) => u.wait((m) => !!m.start)));
      assert.equal(new Set(begins.map((m) => m.start)).size, 1);
      const start = begins[0].start;
      b.send('input', { events: [{ n: 0, kind: 'slash', at: 1810 }] });
      c.ws.close(1000, 'test');
      await a.wait((r) => r.players?.some((p: any) => !p.online));
      const again = await join(code, c.key);
      assert.equal(again.first.me, c.first.me);
      assert.equal(again.first.start, start);
      assert(again.first.players.every((p: any) => p.score === 0));
      const send = (user: any, n: number, at: number, kind = 'slash') =>
        user.send('input', { events: [{ n, at, kind }] });
      const until = async (t: number) => later(Math.max(0, start + t - Date.now()));
      const due = initial(2).due;
      const users = [a, b, again, d];
      await until(due);
      send(d, 0, due);
      send(again, 0, due);
      let time = due;
      for (let j = 0; j < 3; j++) {
        if (j) time += gap(j, 2);
        await until(time + 195);
        send(a, j, time + 184, 'miss');
        send(b, j, time + 184, 'miss');
        if (j) {
          send(d, j, time);
          send(again, j, time);
        }
      }
      const alive = await a.wait((r) => r.start && r.players.filter((p: any) => !p.hearts).length === 2);
      assert.equal(alive.finished, false);
      again.send('leave');
      const one = await a.wait((r) => r.players?.some((p: any) => p.left));
      assert(!one.finished);
      time += gap(3, 2);
      await until(time + 50);
      send(d, 3, time);
      const ongoing = await a.wait((r) => r.players?.some((p: any) => p.combo === 4));
      assert.equal(ongoing.finished, false);
      // No input from the final player. Server alarms must consume three
      // hearts and return the result to the two eliminated spectators.
      await until(time + gap(4, 2) + gap(5, 2) + gap(6, 2) + 1900);
      const finished = await a.wait((r) => r.finished);
      assert.equal(finished.players.find((p: any) => p.id === d.first.me).hearts, 0);
      a.send('again');
      const rematch = await b.wait((r) => r.round === 2);
      assert(!rematch.finished && !rematch.start && rematch.players.length === 3);
      assert(rematch.players.every((p: any) => p.score === 0 && p.hearts === 3 && !p.ready));
      for (const s of [a, b, d]) s.ws.close(1000, 'done');
    } finally {
      await mf.dispose();
    }
  },
);
