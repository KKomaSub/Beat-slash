import {
  GUARD,
  BOLT,
  nextEnemy,
  hp,
  gap,
  deadline,
  tolerance,
  initial,
  type Input,
  type Stats,
  type Action,
  type Grade,
} from './rules';

// The browser and room server both resolve these inputs. No score, health,
// or time limit comes from a client message.
export function resolve(s: Stats, diff: number, m: Input): Grade | null {
  const { n, at, kind } = m;
  if (s.hearts === 0 || n !== s.n || !Number.isSafeInteger(at) || at < 0) return null;
  const end = deadline(s, diff),
    oldDue = s.due;
  if (kind === 'miss') {
    if (at !== end) return null;
  } else {
    // A late tap belongs to the expired enemy, never the one still above it.
    const available = n === 0 ? 0 : s.due - gap(n, diff) * 0.68;
    if (at < available || at - s.last < Math.min(185, gap(n, diff) * 0.31) || at > end) return null;
  }
  let target = nextEnemy(n),
    g: Grade;
  if (kind === 'shield') {
    if (s.guard < GUARD) return null;
    s.guard = 0;
    g = 'shield';
  } else if (kind === 'bolt') {
    if (s.bolt < BOLT) return null;
    s.bolt = 0;
    target = nextEnemy(nextEnemy(target));
    s.kills += 3;
    s.combo += 3;
    s.score += 3000;
    g = 'bolt';
  } else if (kind === 'miss' || (kind === 'slash' && at < oldDue - tolerance(n, diff))) {
    g = kind === 'miss' ? 'miss' : 'early';
    s.hearts--;
    s.combo = 0;
    if (!s.hearts) s.death = at;
  } else if (kind === 'slash') {
    const perfect = Math.abs(at - oldDue) <= tolerance(n, diff) * 0.43;
    g = perfect ? 'perfect' : 'good';
    s.combo++;
    s.perfect += Number(perfect);
    s.guard = Math.min(GUARD, s.guard + 1);
    s.bolt = Math.min(BOLT, s.bolt + (perfect ? 2 : 1));
    s.score += (perfect ? 1000 : 600) + Math.min(30, s.combo - 1) * 15;
    if (hp(n) === 1) s.kills++;
    target = n + 1;
  } else return null;
  s.best = Math.max(s.best, s.combo);
  s.last = at;
  s.grade = g;
  while (s.n < target) s.due += gap(++s.n, diff);
  return g;
}
export function expire(s: Stats, diff: number, at: number, report?: (v: Input) => void) {
  while (s.hearts > 0 && at > deadline(s, diff)) {
    const m: Input = { n: s.n, at: deadline(s, diff), kind: 'miss' };
    resolve(s, diff, m);
    report?.(m);
  }
}
export type Impact = { command: Input; grade: Grade };
export class Board {
  stats: Stats;
  constructor(
    public diff: number,
    private impact: (hit: Impact) => void = () => {},
  ) {
    this.stats = initial(diff);
  }
  tick(at: number) {
    expire(this.stats, this.diff, at, (command) => this.impact({ command, grade: 'miss' }));
  }
  act(at: number, kind: Action) {
    const n = this.stats.n;
    this.tick(at);
    if (this.stats.n !== n || kind === 'miss') return;
    const command = { n, at: Math.round(at), kind };
    const grade = resolve(this.stats, this.diff, command);
    if (grade) this.impact({ command, grade });
    return grade;
  }
}
