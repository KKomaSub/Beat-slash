import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Board, expire, resolve } from '../app/board';
import {
  initial,
  deadline,
  statPlayer,
  complete,
  ranked,
  season,
  southern,
  gap,
  inReach,
  tolerance,
} from '../app/rules';
import { split, panelAt, localPoint } from '../app/controls';
test('Winter in Seoul, and reversed months in the Southern Hemisphere', () => {
  for (let m = 1; m <= 12; m++) {
    const n = [0, 0, 1, 1, 1, 2, 2, 2, 3, 3, 3, 0][m - 1];
    assert.equal(season(m, southern('Asia/Seoul')), n);
    assert.equal(season(m, southern('Australia/Sydney')), (n + 2) % 4);
  }
});
for (const diff of [0, 1, 2]) {
  test('Early, missed, and late swings only consume one heart per contact ' + diff, () => {
    const b = new Board(diff);
    const s = b.stats;
    assert.equal(b.act(530, 'slash'), 'early');
    assert.equal(s.hearts, 2);
    b.act(570, 'slash');
    assert.equal(s.hearts, 2);
    const late = deadline(s, diff) + 4;
    b.act(late, 'slash');
    b.act(late + 14, 'slash');
    assert.equal(s.hearts, 1);
    assert(!s.death);
    b.tick(deadline(s, diff) + 1);
    assert.equal(s.hearts, 0);
    assert(s.death > 0);
    const frozen = JSON.stringify(s);
    b.tick(80000);
    b.act(s.due, 'slash');
    assert.equal(JSON.stringify(s), frozen);
  });
  test('Survives thousands of hits without a clock limit ' + diff, () => {
    const b = new Board(diff);
    for (let i = 0; i < 2600; i++) {
      const s = b.stats;
      const dt = tolerance(i, diff);
      assert(inReach(s, diff, s.due - dt));
      assert(!inReach(s, diff, s.due - dt - 1));
      assert.equal(b.act(s.due, 'slash'), 'perfect');
    }
    assert.equal(b.stats.hearts, 3);
    assert.equal(b.stats.kills, 2340);
    assert.equal(b.stats.combo, 2600);
    assert(gap(42, diff) < gap(2, diff));
    assert(b.stats.due > 600000);
  });
}
test('A boss rebounds once and a failed first strike cannot cause a second loss', () => {
  const b = new Board(1),
    s = b.stats;
  for (let i = 0; i < 8; i++) b.act(s.due, 'slash');
  assert.equal(s.n, 8);
  b.tick(deadline(s, 1) + 2);
  assert.equal(s.n, 10);
  assert.equal(s.hearts, 2);
  for (let i = 0; i < 9; i++) b.act(s.due, 'slash');
  assert.equal(s.n, 19);
  assert.equal(s.kills, 16);
  b.act(s.due, 'slash');
  assert.equal(s.kills, 17);
});
test('Uncharged skill has no effect. Guard deflects one and lightning clears three', () => {
  const b = new Board(0);
  const s = b.stats;
  assert(!b.act(s.due, 'bolt'));
  assert(!b.act(s.due, 'shield'));
  for (let i = 0; i < 5; i++) b.act(s.due, 'slash');
  assert.equal(b.act(s.due - 480, 'shield'), 'shield');
  assert.equal(s.hearts, 3);
  assert.equal(b.act(s.due - 420, 'bolt'), 'bolt');
  assert.equal(s.kills, 8);
  assert.equal(s.n, 10);
  assert(!s.guard && !s.bolt);
});
test('2, 3 and 4 players continue until the last death. Slow frames cannot postpone elimination', () => {
  for (const count of [2, 3, 4]) {
    const boards = Array.from({ length: count }, () => new Board(1));
    const players = () => boards.map((b, i) => statPlayer(b.stats, i));
    for (let i = 1; i < count; i++) {
      for (let j = 0; j < i * 2; j++) boards[i].act(boards[i].stats.due, 'slash');
    }
    for (let i = 0; i < count; i++) {
      assert(!complete(players()));
      boards[i].tick(800000);
      assert.equal(boards[i].stats.hearts, 0);
      assert.equal(complete(players()), i === count - 1);
    }
    assert.equal(players().sort(ranked)[0].name, 'P' + count);
  }
});
test('Zone mapping and rotations isolate simultaneous pointers', () => {
  for (const [w, h] of [
    [360, 720],
    [930, 424],
    [1536, 900],
    [800, 1024],
  ])
    for (const count of [1, 2, 3, 4]) {
      const zones = split(w, h, count, true);
      zones.forEach((z, i) => {
        const x = z.x + z.w * (z.flip ? 0.8 : 0.2),
          y = z.y + z.h * (z.flip ? 0.1 : 0.9);
        assert.equal(panelAt(zones, x, y), i);
        const pt = localPoint(z, x, y);
        assert(Math.abs(pt.x - z.w * 0.2) < 0.001 && Math.abs(pt.y - z.h * 0.9) < 0.001);
      });
    }
});
test('An invalid input cannot directly set HP or points', () => {
  const s = initial(1);
  assert(!resolve(s, 1, { kind: 'slash', at: s.due, n: 2 }));
  assert(!resolve(s, 1, { kind: 'miss', at: 0, n: 0 }));
  assert.deepEqual(s, initial(1));
  expire(s, 1, 30000);
  assert.equal(s.hearts, 0);
  assert.equal(s.score, 0);
});

import { buttonAt, layout, heightAboveLine, remaining } from '../app/geometry';
test('Every visible opponent reaches the line at its hit time, including rebounds', () => {
  for (let diff = 0; diff < 3; diff++) {
    const b = new Board(diff),
      s = b.stats;
    for (let j = 0; j < 250; j++) {
      const hit = s.due + (j % 2 ? 1 : -1) * Math.round(0.8 * tolerance(s.n, diff));
      assert.equal(heightAboveLine(s, diff, s.due), 0);
      const old = heightAboveLine(s, diff, hit);
      assert.equal(b.act(hit, 'slash'), 'good');
      if (s.n % 10 === 9) {
        assert(Math.abs(heightAboveLine(s, diff, hit) - old) < 0.00001);
        assert(heightAboveLine(s, diff, (hit + s.due) / 2) > 0.44);
      } else if (s.n % 10 !== 0) {
        assert(Math.abs(remaining(s, diff, hit) - old - 1) < 0.00001);
      }
    }
  }
});
test('Controls can be tapped independently in each orientation and panel', () => {
  for (const [w, h] of [
    [360, 740],
    [740, 360],
    [1440, 900],
    [480, 900],
  ]) {
    for (let n = 1; n <= 4; n++)
      for (const zone of split(w, h, n, true)) {
        const m = layout(zone.w, zone.h);
        for (let j = 0; j < 3; j++) {
          const x = m.cx + m.space * (j - 1),
            y = m.cy;
          const pt = localPoint(
            zone,
            zone.x + (zone.flip ? zone.w - x : x),
            zone.y + (zone.flip ? zone.h - y : y),
          );
          assert.equal(buttonAt(m, pt.x, pt.y), j);
          assert(x > m.r && x + m.r < m.w && y + m.r < m.h);
        }
        assert.equal(buttonAt(m, m.cx, m.line), 0);
      }
  }
});
