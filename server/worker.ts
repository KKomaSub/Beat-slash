import { DurableObject } from 'cloudflare:workers';
import { deadline, complete, initial } from '../app/rules';
import { resolve, expire } from '../app/board';
import type { Participant, Lobby } from '../app/rules';

type Env = { ROOMS: DurableObjectNamespace<BeatRoom> };
type Player = Participant & { key: string; off: number; resumeUntil: number };
type Room = Omit<Lobby, 'now' | 'me' | 'players'> & { players: Player[] };
type Tag = { code: string; create: boolean; id?: string; stamp: number; count: number };
const validIndex = (x: unknown): x is number =>
  typeof x === 'number' && Number.isInteger(x) && x >= 0 && x < 3;
const fresh = (diff: number) => ({
  ready: false,
  left: false,
  off: 0,
  resumeUntil: 0,
  ...initial(diff),
});
const send = (ws: WebSocket, v: unknown) => {
  if (ws.readyState === 1) ws.send(JSON.stringify(v));
};
const ROOM = 'survival-v2';
const GRACE = 1800;
function update(r: Room, now: number) {
  for (const p of r.players) {
    if (p.off && now - p.off >= 12500) p.left = true;
    // Keep time moving when a phone sleeps. Delayed packets get a short
    // grace period, but a silent device cannot keep a whole room waiting.
    if (r.start && !r.finished && !p.left && !p.off && now >= p.resumeUntil)
      expire(p, r.diff, now - r.start - GRACE);
  }
  if (r.start && complete(r.players)) r.finished = true;
  if (!r.start) r.players = r.players.filter((p) => !p.left);
  if (!r.players.some((p) => p.id === r.host && !p.left))
    r.host = r.players.find((p) => !p.left)?.id || '';
}

export class BeatRoom extends DurableObject<Env> {
  fetch(req: Request) {
    const url = new URL(req.url),
      code = url.searchParams.get('room') || '';
    const [client, server] = Object.values(new WebSocketPair());
    if (this.ctx.getWebSockets().length >= 12) return new Response('Full', { status: 429 });
    this.ctx.acceptWebSocket(server);
    server.serializeAttachment({
      code,
      create: url.searchParams.has('new'),
      stamp: Date.now(),
      count: 0,
    });
    return new Response(null, { status: 101, webSocket: client });
  }
  publish(r: Room) {
    this.ctx.storage.kv.put(ROOM, r);
    const players = r.players.map(({ key, off, resumeUntil, ...p }) => ({ ...p, online: !off }));
    for (const ws of this.ctx.getWebSockets()) {
      const a = ws.deserializeAttachment() as Tag;
      if (a.id && r.players.some((p) => p.id === a.id))
        send(ws, { ...r, players, now: Date.now(), me: a.id });
    }
    const times = r.players.filter((p) => p.off && !p.left).map((p) => p.off + 12501);
    if (r.start && !r.finished)
      for (const p of r.players) {
        if (!p.left && p.hearts > 0 && !p.off)
          times.push(Math.max(p.resumeUntil + 5, r.start + deadline(p, r.diff) + GRACE + 10));
      }
    if (times.length) this.ctx.waitUntil(this.ctx.storage.setAlarm(Math.min(...times)));
    else if (!r.host) this.ctx.waitUntil(this.ctx.storage.setAlarm(Date.now() + 15000));
  }
  alarm() {
    const r = this.ctx.storage.kv.get<Room>(ROOM);
    if (!r) return;
    update(r, Date.now());
    if (!r.host) {
      this.ctx.storage.kv.delete(ROOM);
      return;
    }
    this.publish(r);
  }
  webSocketMessage(ws: WebSocket, data: string | ArrayBuffer) {
    const a = ws.deserializeAttachment() as Tag,
      now = Date.now();
    const fail = (error: string, close = false) => {
      send(ws, { error, fatal: close });
      if (close) ws.close(4000, error);
    };
    if (now - a.stamp > 1000) {
      a.stamp = now;
      a.count = 0;
    }
    if (++a.count > 15 || typeof data !== 'string' || data.length > 1024) return ws.close(4001, 'Rate');
    ws.serializeAttachment(a);
    let m;
    try {
      m = JSON.parse(data);
    } catch {
      return;
    }
    if (!m || typeof m !== 'object') return;
    if (m.op === 'clock' && Number.isFinite(m.t) && a.id) return send(ws, { t: m.t, now });
    let r = this.ctx.storage.kv.get<Room>(ROOM);
    if (r) update(r, now);
    if (m.op === 'enter' && !a.id) {
      if (m.v !== 2) return fail('새로고침 후 다시 입장하세요', true);
      if (!/^[a-f0-9-]{36}$/.test(m.key) || typeof m.name !== 'string')
        return fail('접속을 다시 시도하세요', true);
      if (a.create) {
        if (r?.host) return fail('방을 다시 만들어 주세요', true);
        if (!validIndex(m.diff)) return fail('난이도를 확인하세요', true);
        r = {
          code: a.code,
          host: '',
          round: 1,
          start: 0,
          players: [],

          diff: m.diff,
          finished: false,
        };
      }
      if (!r || (!a.create && !r.host)) return fail('방 코드를 확인하세요', true);
      let p = r.players.find((p) => p.key === m.key && !p.left);
      if (p) {
        for (const other of this.ctx.getWebSockets()) {
          if (other.deserializeAttachment()?.id === p.id) {
            other.serializeAttachment({});
            other.close(4000, 'Replaced');
          }
        }
        p.off = 0;
        p.resumeUntil = now + 700;
      } else {
        if (r.start) return fail('이미 시작한 대결입니다', true);
        if (r.players.length >= 4) return fail('방이 가득 찼습니다', true);
        const name =
          m.name
            .replace(/[^a-zA-Z0-9가-힣ㄱ-ㅎㅏ-ㅣ _-]/g, '')
            .trim()
            .slice(0, 10) || '플레이어';
        let nick = name,
          i = 2;
        while (r.players.some((x) => x.name === nick)) nick = name.slice(0, 8) + i++;
        p = { ...fresh(r.diff), name: nick, key: m.key, id: crypto.randomUUID().slice(0, 8) };
        r.players.push(p);
        if (!r.host) r.host = p.id;
      }
      a.id = p.id;
      ws.serializeAttachment(a);
      return this.publish(r);
    }
    if (!r || !a.id) return;
    const p = r.players.find((u) => u.id === a.id && !u.left);
    if (!p) return fail('대결방 연결이 끝났습니다', true);
    const host = r.host === p.id;
    if (m.op === 'leave') {
      p.left = true;
      ws.serializeAttachment({});
      ws.close(1000);
      update(r, now);
    } else if (m.round !== r.round) return;
    else if (m.op === 'ready' && !r.start) p.ready = !!m.value;
    else if (m.op === 'start' && host && !r.start) {
      if (r.players.length < 2 || r.players.some((u) => u.off || !u.ready))
        return fail('모두 준비되면 시작할 수 있어요');
      r.start = now + 2400;
    } else if (m.op === 'input' && r.start && !r.finished && p.hearts > 0) {
      if (!Array.isArray(m.events) || m.events.length > 20) return;
      let changed = false;
      for (const event of m.events) {
        if (
          !event ||
          !Number.isSafeInteger(event.at) ||
          event.at > now - r.start + 350 ||
          event.at < now - r.start - 13700
        )
          continue;
        if (resolve(p, r.diff, event)) changed = true;
      }
      if (!changed) return;
      update(r, now);
    } else if (m.op === 'again' && host && r.finished) {
      r.round++;
      r.start = 0;
      r.finished = false;
      r.players = r.players.filter((u) => !u.left && !u.off).map((u) => ({ ...u, ...fresh(r!.diff) }));
    } else return;
    this.publish(r);
  }
  gone(ws: WebSocket) {
    const id = ws.deserializeAttachment()?.id;
    if (!id) return;
    const r = this.ctx.storage.kv.get<Room>(ROOM),
      p = r?.players.find((x) => x.id === id);
    if (!r || !p || p.left || p.off) return;
    p.off = Date.now();
    this.publish(r);
  }
  webSocketClose(ws: WebSocket, code: number) {
    this.gone(ws);
    if (ws.readyState < 2) ws.close(code === 1000 ? code : 1000);
  }
  webSocketError(ws: WebSocket) {
    this.gone(ws);
    ws.close(1011, 'Connection');
  }
}

export default {
  async fetch(request: Request, env: Env) {
    const u = new URL(request.url);
    if (u.pathname === '/region') {
      const lat = parseFloat(String(request.cf?.latitude ?? ''));
      return Response.json(
        { south: Number.isFinite(lat) ? lat < 0 : null },
        { headers: { 'Cache-Control': 'private, no-store' } },
      );
    }
    if (u.pathname !== '/connect') return new Response('Not found', { status: 404 });
    if (request.headers.get('Upgrade')?.toLowerCase() !== 'websocket')
      return new Response('WebSocket', { status: 426 });
    const origin = request.headers.get('Origin');
    if (origin && origin !== u.origin) return new Response('Origin', { status: 403 });
    const code = u.searchParams.has('new')
      ? String(100000 + (crypto.getRandomValues(new Uint32Array(1))[0] % 900000))
      : u.searchParams.get('room') || '';
    if (!/^\d{6}$/.test(code)) return new Response('Code', { status: 400 });
    u.searchParams.set('room', code);
    return env.ROOMS.getByName(code).fetch(new Request(u, request));
  },
} satisfies ExportedHandler<Env>;
