import { type Note, award, grade, initial, windows } from './rules';

export class Board {
  readonly stats = initial();
  readonly grades: Int8Array;
  head = 0;
  marks = '';
  constructor(
    readonly notes: Note[],
    readonly diff: number,
  ) {
    this.grades = new Int8Array(notes.length).fill(-1);
  }
  expire(t: number, miss: (n: Note) => void) {
    while (this.head < this.notes.length && this.notes[this.head].t < t - windows[this.diff]) {
      const n = this.notes[this.head];
      this.record(this.head, 0);
      miss(n);
    }
  }
  private record(i: number, g: number) {
    this.grades[i] = g;
    // Settle in chart order so a simultaneous two-note cut scores identically on all devices.
    while (this.head < this.notes.length && this.grades[this.head] >= 0) {
      const value = this.grades[this.head++];
      this.marks += value;
      award(this.stats, value);
    }
  }
  cut(t: number, lane: number, accept: (n: Note) => boolean) {
    let d = Infinity,
      index = -1;
    for (let i = this.head; i < this.notes.length; i++) {
      const n = this.notes[i];
      if (n.t > t + windows[this.diff]) break;
      if (this.grades[i] !== -1 || n.lane !== lane) continue;
      const error = Math.abs(n.t - t);
      if (error < d && grade(this.diff, error) > 0 && accept(n)) {
        index = i;
        d = error;
      }
    }
    if (index === -1) return;
    const g = grade(this.diff, d);
    this.record(index, g);
    return { note: this.notes[index], g };
  }
}
