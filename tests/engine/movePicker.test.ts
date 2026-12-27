import { describe, expect, test } from 'vitest';
import { pickMove } from '../../src/engine/opponent/movePicker.ts';
import { PROFILES } from '../../src/engine/opponent/profiles.ts';
import type { ScoredMove } from '../../src/engine/stockfishClient.ts';
import { winChance } from '../../src/engine/winChance.ts';

/** The same "random" numbers in every run, so these tests always give the same result. */
function dice(seed = 1): () => number {
  let state = seed;
  return () => {
    state = (state * 48271) % 2147483647;
    return state / 2147483647;
  };
}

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

const { easy, medium } = PROFILES;
if (!('spread' in easy.style) || !('spread' in medium.style)) throw new Error('Easy and Medium use the move picker');
const STYLES = { easy: easy.style, medium: medium.style };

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
    expect(pickMove([{ move: 'e8d8', score: { cp: -900 } }], STYLES.easy, dice())).toBe('e8d8');
  });

  test('prefers better moves', () => {
    for (const style of Object.values(STYLES)) {
      const share = shares(position, style);
      expect(share.best).toBeGreaterThan(share.weak ?? 0);
      expect(share.weak).toBeGreaterThan(share['piece lost'] ?? 0);
    }
  });

  test('makes more and bigger mistakes on Easy than on Medium', () => {
    const [onEasy, onMedium] = [shares(position, STYLES.easy), shares(position, STYLES.medium)];
    const mistakes = (share: Record<string, number>) => (share['pawn lost'] ?? 0) + (share['piece lost'] ?? 0);
    expect(mistakes(onEasy)).toBeGreaterThan(1.3 * mistakes(onMedium));
    expect(mistakes(onMedium)).toBeGreaterThan(5);
  });

  test('hardly ever gives the queen away for nothing', () => {
    for (const style of Object.values(STYLES)) expect(shares(position, style)['queen lost']).toBeLessThan(2);
  });

  test('sees when a move allows checkmate at once', () => {
    const lost: ScoredMove[] = [
      { move: 'plays on', score: { cp: -900 } },
      { move: 'walks into it', score: { mate: -1 } },
    ];
    for (const style of Object.values(STYLES)) {
      const share = shares(lost, { ...style, slip: 0 });
      expect(share['walks into it']).toBeLessThan(5);
    }
  });

  test('gives checkmate most of the time when it can', () => {
    const winning: ScoredMove[] = [
      { move: 'checkmate', score: { mate: 1 } },
      { move: 'checkmate later', score: { mate: 4 } },
      ...Array.from({ length: 12 }, (_, i) => ({ move: `good ${i}`, score: { cp: 1200 - 50 * i } })),
    ];
    expect(shares(winning, STYLES.medium).checkmate).toBeGreaterThan(80);
    expect(shares(winning, STYLES.easy).checkmate).toBeGreaterThan(60);
  });
});
