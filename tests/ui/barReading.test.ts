import { describe, expect, test } from 'vitest';
import type { Score } from '../../src/core/types.ts';
import { barReading } from '../../src/ui/play/barReading.ts';

const read = (evaluation: Score | null) => barReading(evaluation, null);

describe('during a game', () => {
  test.each<[Score | null, string, string]>([
    [{ cp: 150 }, '+1.5', 'White is better by 1.5'],
    [{ cp: -80 }, '−0.8', 'Black is better by 0.8'],
    [{ cp: 0 }, '0.0', 'Equal'],
    // Too small to see, so without a plus or minus.
    [{ cp: 4 }, '0.0', 'Equal'],
    [{ cp: -4 }, '0.0', 'Equal'],
    [{ cp: 994 }, '+9.9', 'White is better by 9.9'],
    [{ cp: 995 }, '+10', 'White is better by 10'],
    [{ cp: -8330 }, '−83', 'Black is better by 83'],
    [{ mate: 3 }, 'M3', 'White can force checkmate in 3 moves'],
    [{ mate: 1 }, 'M1', 'White can force checkmate in 1 move'],
    [{ mate: -12 }, '−M12', 'Black can force checkmate in 12 moves'],
    [null, '–', 'No evaluation'],
  ])('%j reads %s: %s', (evaluation, label, spoken) => {
    expect(read(evaluation)).toMatchObject({ label, spoken });
  });

  test('White’s part of the bar is half when both sides are equal, and grows with White’s advantage', () => {
    expect(read({ cp: 0 }).white).toBe(50);
    expect(read(null).white).toBe(50);
    const parts = [-900, -300, -50, 0, 50, 300, 900].map((cp) => read({ cp }).white);
    expect(parts).toEqual([...parts].sort((a, b) => a - b));
    expect(new Set(parts).size).toBe(parts.length);
    expect(read({ cp: 150 }).white).toBeCloseTo(100 - read({ cp: -150 }).white);
  });

  test('a small advantage can be seen', () => {
    expect(read({ cp: 50 }).white).toBeGreaterThan(54);
  });

  test('only a forced checkmate fills the whole bar', () => {
    expect(read({ mate: 9 }).white).toBe(100);
    expect(read({ mate: -9 }).white).toBe(0);
    expect(read({ cp: 9000 }).white).toBe(95);
    expect(read({ cp: -9000 }).white).toBe(5);
  });

  test('the number stands at the end of the side that is better', () => {
    expect(read({ cp: 20 }).end).toBe('w');
    expect(read({ cp: -20 }).end).toBe('b');
    // "0.0" always stands at the same end.
    expect(read({ cp: -4 }).end).toBe('w');
    expect(read({ mate: 2 }).end).toBe('w');
    expect(read({ mate: -2 }).end).toBe('b');
  });
});

describe('after a game, the bar shows the result instead', () => {
  test.each([
    ['White won', 'w', { white: 100, end: 'w', label: '1–0' }],
    ['Black won', 'b', { white: 0, end: 'b', label: '0–1' }],
    ['Draw', null, { white: 50, end: 'w', label: '½–½' }],
  ] as const)('%s', (spoken, winner, reading) => {
    expect(barReading({ cp: 40 }, { winner, reason: 'resignation' })).toEqual({ ...reading, spoken });
  });
});
