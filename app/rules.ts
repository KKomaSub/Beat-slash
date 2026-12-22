export const tracks = [
  { file: 'jingle', name: 'Jingle Rush', bpm: 128, bars: 32, style: '크리스마스 팝' },
  { file: 'moon', name: 'Moon Lagoon', bpm: 108, bars: 20, style: '트로피컬 팝' },
  { file: 'neon', name: 'Neon Drive', bpm: 152, bars: 32, style: '일렉트로' },
];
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
export function lengthOf(song: number) {
  const s = tracks[song];
  return (s.bars * 240) / s.bpm;
}
export function duration(seconds: number) {
  const s = Math.round(seconds);
  return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
}
export type Note = { t: number; lane: number };
export const windows = [0.215, 0.176, 0.143];
export function chart(song: number, diff: number) {
  const { bars, bpm } = tracks[song],
    beat = 60 / bpm,
    notes: Note[] = [];
  const routes = [
    [1, 2, 3, 2, 1, 0, 1, 2],
    [0, 1, 2, 3, 3, 2, 1, 0],
    [2, 1, 2, 3, 1, 0, 2, 1],
    [1, 0, 1, 2, 3, 2, 0, 1],
    [3, 2, 1, 0, 1, 0, 1, 2],
    [0, 2, 1, 3, 2, 0, 2, 1],
  ];
  let index = 0;
  for (let bar = 0; bar < bars; bar++) {
    const peak = (bar >= 8 && bar < 16) || bar >= bars - 8;
    const phrase = routes[(song * 2 + Math.floor(bar / 2)) % routes.length];
    for (let i = 0; i < 8; i++) {
      const b = 4 * bar + i / 2;
      if (b < 2 || b > bars * 4 - 1) continue;
      if (diff === 0 && i % 4 !== 0 && !(peak && i === 6)) continue;
      if (diff === 1 && i % 2 !== 0 && !(bar >= 4 && ((peak && i === 5) || (bar % 4 === 3 && i === 3))))
        continue;
      if (diff === 2 && i % 2 !== 0 && !((peak && i !== 1) || i === 3 || (bar % 2 && i === 7))) continue;
      let lane = phrase[index++ % 8];
      const last = notes.at(-1);
      if (last && last.lane === lane && b * beat - last.t < 0.35) lane = (lane + 1) % 4;
      const pair =
        bar > 1 &&
        i === (diff === 1 ? 4 : 0) &&
        ((diff === 1 && bar % 4 === 3) || (diff === 2 && bar % 2 === 1));
      if (pair) lane = Math.min(2, lane);
      notes.push({ t: b * beat, lane });
      if (pair) notes.push({ t: b * beat, lane: lane + 1 });
    }
  }
  return notes;
}
export const initial = () => ({ score: 0, combo: 0, best: 0, hit: [0, 0, 0, 0] });
export type Stats = ReturnType<typeof initial>;
export function award(s: Stats, g: number) {
  s.hit[g]++;
  s.combo = g ? s.combo + 1 : 0;
  s.best = Math.max(s.best, s.combo);
  s.score += [0, 420, 730, 1000][g] + (g ? Math.min(50, s.combo - 1) * 4 : 0);
}
export function tally(marks: string) {
  const s = initial();
  for (const m of marks) award(s, +m);
  return s;
}
export function accuracy(s: Stats) {
  return (
    Math.round(
      (1000 * (s.hit[3] + 0.75 * s.hit[2] + 0.4 * s.hit[1])) /
        Math.max(
          1,
          s.hit.reduce((a, b) => a + b, 0),
        ),
    ) / 10
  );
}
export function grade(diff: number, offset: number) {
  const err = Math.abs(offset);
  return err > windows[diff]
    ? 0
    : err <= [0.084, 0.066, 0.052][diff]
      ? 3
      : err <= [0.148, 0.119, 0.097][diff]
        ? 2
        : 1;
}
export type Participant = {
  online?: boolean;
  id: string;
  name: string;
  ready: boolean;
  left: boolean;
  done: boolean;
  score: number;
  best: number;
  acc: number;
};
export type Lobby = {
  code: string;
  now: number;
  me: string;
  host: string;
  round: number;
  start: number;
  players: Participant[];
  song: number;
  diff: number;
  finished: boolean;
};
