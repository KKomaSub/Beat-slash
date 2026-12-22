import { test } from 'node:test';
import assert from 'node:assert/strict';
import { chart, tracks, lengthOf, season, southern, grade, tally, accuracy } from '../app/rules';
import { Board } from '../app/board';
import { distanceSq, split } from '../app/controls';

test('Local calendar, both hemispheres and season boundaries', () => {
  for (let month = 1; month <= 12; month++) {
    const expected = [0, 0, 1, 1, 1, 2, 2, 2, 3, 3, 3, 0][month - 1];
    assert.equal(season(month, southern('Asia/Seoul')), expected);
    assert.equal(season(month, southern('Australia/Sydney')), (expected + 2) % 4);
  }
});
test('Local multiplayer has distinct hit zones on small and large screens', () => {
  for (const [w, h] of [
    [360, 720],
    [930, 424],
    [1536, 900],
    [800, 1024],
  ]) {
    for (let count = 1; count <= 4; count++) {
      const zones = split(w, h, count, true);
      for (const z of zones) {
        assert(z.x >= 0 && z.x + z.w <= w + 0.01 && z.y >= 0 && z.y + z.h <= h + 0.01);
        assert.equal(
          zones.filter(
            (a) =>
              Math.max(z.x, a.x) < Math.min(z.x + z.w, a.x + a.w) - 0.01 &&
              Math.max(z.y, a.y) < Math.min(z.y + z.h, a.y + a.h) - 0.01,
          ).length,
          1,
        );
      }
    }
  }
  assert.equal(distanceSq(30, 30, 0, 0, 80, 80), 0);
  assert.equal(distanceSq(40, 60, 0, 20, 40, 20), 1600);
});
for (const i of [0, 1, 2])
  for (const d of [0, 1, 2])
    test(tracks[i].name + ' ' + d, () => {
      const notes = chart(i, d);
      let m = 0;
      const b = new Board(notes, d);
      const miss = new Board(notes, d);
      assert(notes.length > 10 && notes.at(-1)!.t < lengthOf(i) - 0.27);
      assert.deepEqual(notes, chart(i, d));
      for (let j = 0; j < notes.length; j++) {
        const n = notes[j];
        assert(n.lane >= 0 && n.lane < 4);
        assert(n.t >= m);
        m = n.t;
        const pair = notes[j + 1]?.t === n.t;
        if (pair) {
          assert.equal(notes[j + 1].lane, n.lane + 1);
          assert.equal(b.cut(n.t, n.lane + 1, () => true)?.g, 3);
          j++;
        }
        assert.equal(b.cut(n.t, n.lane, () => true)?.g, 3);
        assert.equal(
          b.cut(n.t, n.lane, () => true),
          undefined,
        );
      }
      assert.equal(accuracy(b.stats), 100);
      assert.equal(b.stats.best, notes.length);
      assert.deepEqual(tally(b.marks), b.stats);
      miss.expire(lengthOf(i), () => {});
      assert.equal(miss.stats.hit[0], notes.length);
      assert.equal(grade(d, 0), 3);
      assert.equal(grade(d, 0.37), 0);
      if (d > 0) assert(chart(i, d - 1).length < notes.length);
    });

test('Four players score independently even with skipped animation frames', () => {
  const notes = chart(2, 2);
  const boards = Array.from({ length: 4 }, () => new Board(notes, 2));
  const fractions = [1, 2, 4, Infinity];
  for (let j = 0; j < notes.length; j++)
    for (let player = 0; player < 4; player++) {
      const b = boards[player],
        n = notes[j],
        t = n.t + 0.04;
      b.expire(t, () => {});
      if (player < 3 && j % fractions[player] === 0) b.cut(t, n.lane, () => true);
    }
  for (const b of boards) {
    b.expire(lengthOf(2), () => {});
    assert.equal(b.marks.length, notes.length);
    assert.deepEqual(tally(b.marks), b.stats);
  }
  assert.equal(accuracy(boards[0].stats), 100);
  assert(boards[0].stats.score > boards[1].stats.score && boards[1].stats.score > boards[2].stats.score);
  assert.equal(boards[3].stats.score, 0);
});
test('A swipe can reach the second target first or miss its partner', () => {
  const notes = [
    { t: 2, lane: 0 },
    { t: 2, lane: 1 },
  ];
  const b = new Board(notes, 1);
  assert.equal(
    b.cut(2, 1, () => false),
    undefined,
  );
  assert.equal(b.cut(2, 1, () => true)?.g, 3);
  assert.equal(
    b.cut(2, 1, () => true),
    undefined,
  );
  b.expire(2.5, () => {});
  assert.equal(b.marks, '03');
  assert.equal(b.stats.score, 1000);
});
