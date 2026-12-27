import { describe, expect, test } from 'vitest';
import type { Level } from '../../src/core/types.ts';
import { pickMove } from '../../src/engine/opponent/movePicker.ts';
import { PROFILES } from '../../src/engine/opponent/profiles.ts';
import type { ScoredMove } from '../../src/engine/stockfishClient.ts';
import { winChance } from '../../src/engine/winChance.ts';
import { dice } from '../dice.ts';

/** How often each move is played, in percent, out of many picks. */
function shares(lines: ScoredMove[], settings: { spread: number; slip: number }): Record<string, number> {
  const count = Object.fromEntries(lines.map(({ move }) => [move, 0]));
  const random = dice();
  const picks = 5000;
  for (let i = 0; i < picks; i++) {
    const move = pickMove(lines, settings, random);
    count[move] = (count[move] ?? 0) + 100 / picks;
  }
  return count;
}

describe('the chance to win', () => {
  test('is a half when both sides are equal, and never leaves 0 to 100', () => {
    expect(winChance({ cp: 0 })).toBe(50);
    expect(winChance({ cp: 300 })).toBeGreaterThan(70);
    expect(winChance({ cp: -300 })).toBeCloseTo(100 - winChance({ cp: 300 }));
    expect(winChance({ mate: 3 })).toBe(100);
    expect(winChance({ mate: -3 })).toBe(0);
  });
});

describe('the move picker', () => {
  const position: ScoredMove[] = [
    { move: 'best', score: { cp: 40 } },
    { move: 'nearly', score: { cp: 20 } },
    { move: 'weak', score: { cp: -60 } },
    { move: 'pawn lost', score: { cp: -130 } },
    { move: 'piece lost', score: { cp: -300 } },
    { move: 'queen lost', score: { cp: -900 } },
  ];

  test('plays the only move there is', () => {
    expect(pickMove([{ move: 'e8d8', score: { cp: -900 } }], PROFILES.easy, dice())).toBe('e8d8');
  });

  test('prefers better moves', () => {
    for (const profile of Object.values(PROFILES)) {
      const share = shares(position, profile);
      expect(share.best).toBeGreaterThan(share.weak ?? 0);
      expect(share.weak).toBeGreaterThanOrEqual(share['piece lost'] ?? 0);
    }
  });

  test('loses pawns and pieces now and then on Easy, but not on Medium and Hard', () => {
    const mistakes = (level: Level) => {
      const share = shares(position, PROFILES[level]);
      return (share['pawn lost'] ?? 0) + (share['piece lost'] ?? 0);
    };
    expect(mistakes('easy')).toBeGreaterThan(3);
    expect(mistakes('medium')).toBeLessThan(1);
    expect(mistakes('hard')).toBe(0);
  });

  test('plays the best move more often on every higher level', () => {
    const best = (level: Level) => shares(position, PROFILES[level]).best ?? 0;
    expect(best('medium')).toBeGreaterThan(best('easy') + 5);
    expect(best('hard')).toBeGreaterThan(best('medium') + 5);
  });

  test('hardly ever gives the queen away for nothing', () => {
    for (const profile of Object.values(PROFILES)) expect(shares(position, profile)['queen lost']).toBeLessThan(2);
  });

  test('sees when a move allows checkmate at once', () => {
    const lost: ScoredMove[] = [
      { move: 'plays on', score: { cp: -900 } },
      { move: 'walks into it', score: { mate: -1 } },
    ];
    for (const profile of Object.values(PROFILES)) {
      const share = shares(lost, { ...profile, slip: 0 });
      expect(share['walks into it']).toBeLessThan(5);
    }
  });

  test('makes a queen when a pawn reaches the other side, unless a queen would spoil the game', () => {
    const winning: ScoredMove[] = [
      { move: 'b7b8r', score: { cp: 905 } },
      { move: 'b7b8q', score: { cp: 900 } },
      { move: 'b7b8n', score: { cp: 890 } },
      { move: 'e1g1', score: { cp: 880 } },
    ];
    const rookIsQuicker: ScoredMove[] = [
      { move: 'b7b8r', score: { mate: 2 } },
      { move: 'b7b8q', score: { cp: 5500 } },
    ];
    const takenAnyway: ScoredMove[] = [
      { move: 'b7b8r', score: { cp: 367 } },
      { move: 'b7b8q', score: { cp: 290 } },
    ];
    const queenIsStalemate: ScoredMove[] = [
      { move: 'b7b8r', score: { cp: 900 } },
      { move: 'b7b8q', score: { cp: 0 } },
    ];
    for (const profile of Object.values(PROFILES)) {
      const share = shares(winning, profile);
      expect(share).toMatchObject({ b7b8r: 0, b7b8n: 0 });
      expect(share.b7b8q).toBeGreaterThan(40);
      expect(shares(rookIsQuicker, profile).b7b8r).toBe(0);
      expect(shares(takenAnyway, profile).b7b8r).toBe(0);
      expect(shares(queenIsStalemate, profile).b7b8r).toBeGreaterThan(90);
    }
  });

  test('gives checkmate most of the time when it can', () => {
    const winning: ScoredMove[] = [
      { move: 'checkmate', score: { mate: 1 } },
      { move: 'checkmate later', score: { mate: 4 } },
      ...Array.from({ length: 12 }, (_, i) => ({ move: `good ${i}`, score: { cp: 1200 - 50 * i } })),
    ];
    expect(shares(winning, PROFILES.hard).checkmate).toBeGreaterThan(99);
    expect(shares(winning, PROFILES.medium).checkmate).toBeGreaterThan(95);
    expect(shares(winning, PROFILES.easy).checkmate).toBeGreaterThan(80);
  });
});
