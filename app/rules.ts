export const levels = ['쉬움', '보통', '어려움'];
export const seasons = ['winter', 'spring', 'summer', 'fall'];
export const titles = ['크리스마스', '벚꽃 호수', '여름 해변', '단풍 숲'];
export function southern(tz: string) {
  return /^(Australia\/|Antarctica\/|Pacific\/(Auckland|Chatham|Port_Moresby|Bougainville|Guadalcanal|Noumea|Fiji|Funafuti|Nauru|Tarawa|Wallis|Efate|Kanton|Enderbury|Tongatapu|Apia|Fakaofo|Pago_Pago|Niue|Rarotonga|Tahiti|Marquesas|Gambier|Pitcairn|Easter|Norfolk)|Indian\/(Christmas|Cocos|Reunion|Mauritius|Antananarivo|Kerguelen|Mayotte|Mahe|Comoro|Chagos)|Africa\/(Johannesburg|Windhoek|Maputo|Gaborone|Harare|Lusaka|Lubumbashi|Luanda|Kinshasa|Brazzaville|Nairobi|Kigali|Bujumbura|Blantyre|Dar_es_Salaam|Mbabane|Maseru)|America\/(Argentina|Buenos_Aires|Catamarca|Cordoba|Mendoza|Jujuy|Rosario|Santiago|Coyhaique|Punta_Arenas|Montevideo|Asuncion|La_Paz|Guayaquil|Lima|Sao_Paulo|Manaus|Recife|Fortaleza|Bahia$|Araguaina|Belem|Cuiaba|Campo_Grande|Porto_Velho|Rio_Branco|Maceio|Santarem|Eirunepe|Noronha)|Atlantic\/(Stanley|South_Georgia|St_Helena)|Asia\/(Jakarta|Makassar|Jayapura|Pontianak|Dili))/.test(
    tz,
  );
}
export function season(month: number, south: boolean) {
  return (Math.floor((month % 12) / 3) + (south ? 2 : 0)) % 4;
}

export const LIFE = 3;
export const GUARD = 5;
export const BOLT = 10;
export const WAVE = 10;
export const wave = (n: number) => Math.floor(n / WAVE) + 1;
export const hp = (n: number) => (n % WAVE === 8 ? 2 : 1);
export const boss = (n: number) => n % WAVE >= 8;
export const nextEnemy = (n: number) => n + hp(n);
export const opening = [2450, 2130, 1810];
export type Action = 'slash' | 'shield' | 'bolt' | 'miss';
export type Input = { n: number; at: number; kind: Action };
export type Grade = 'perfect' | 'good' | 'early' | 'miss' | 'shield' | 'bolt';
export type Stats = {
  n: number;
  due: number;
  hearts: number;
  score: number;
  best: number;
  combo: number;
  kills: number;
  perfect: number;
  guard: number;
  bolt: number;
  death: number;
  last: number;
  grade: Grade | null;
};
export function initial(diff: number): Stats {
  return {
    n: 0,
    due: opening[diff],
    hearts: LIFE,
    score: 0,
    best: 0,
    combo: 0,
    kills: 0,
    perfect: 0,
    guard: 0,
    bolt: 0,
    death: 0,
    last: -1000,
    grade: null,
  };
}
// Durations are in milliseconds on a shared, monotonic game clock. A new wave
// shortens the drop interval. The last two swings belong to a single boss.
const pattern = [1.32, 1, 1, 0.89, 0.89, 1.14, 1, 0.86, 1.2, 0.92];
const startGap = [1220, 990, 795],
  floor = [660, 495, 375],
  step = [53, 48, 39];
export function gap(n: number, diff: number) {
  const w = wave(n);
  const d = Math.max(floor[diff], startGap[diff] - (w - 1) * step[diff]);
  return Math.round(d * (w > 1 ? pattern[n % WAVE] : n === 8 ? 1.16 : n === 9 ? 0.93 : 1));
}
export function tolerance(n: number, diff: number) {
  return Math.round(Math.min([305, 240, 184][diff], gap(n, diff) * 0.294, gap(n + 1, diff) * 0.287));
}
export const deadline = (s: Stats, diff: number) => s.due + tolerance(s.n, diff);
export const inReach = (s: Stats, diff: number, t: number) =>
  s.hearts > 0 && Math.abs(t - s.due) <= tolerance(s.n, diff);
export const eliminated = (p: Participant) => p.left || p.hearts === 0;
export const complete = (players: Participant[]) => players.length > 0 && players.every(eliminated);
export type Participant = Stats & {
  online?: boolean;
  id: string;
  name: string;
  ready: boolean;
  left: boolean;
};
export type Lobby = {
  code: string;
  now: number;
  me: string;
  host: string;
  round: number;
  start: number;
  players: Participant[];
  diff: number;
  finished: boolean;
};
export function ranked(a: Participant, b: Participant) {
  const disqualified = (p: Participant) => Number(p.left && p.hearts > 0);
  return (
    disqualified(a) - disqualified(b) ||
    Number(a.hearts === 0) - Number(b.hearts === 0) ||
    b.death - a.death ||
    b.score - a.score ||
    b.best - a.best
  );
}
export function totalTime(ms: number) {
  const s = Math.floor(ms / 1000);
  return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
}
export function statPlayer(s: Stats, i: number): Participant {
  return { ...s, id: String(i), name: 'P' + (i + 1), left: false, ready: true };
}
