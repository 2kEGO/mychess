import { expect, test } from 'vitest';
import type { EndReason } from '../../src/core/types.ts';
import { dateText, endingText, resultScore } from '../../src/ui/shared/words.ts';

test('the score has a whole point for the winner, and half a point for both in a draw', () => {
  expect(resultScore('w')).toEqual({ text: '1–0', w: '1', b: '0' });
  expect(resultScore('b')).toEqual({ text: '0–1', w: '0', b: '1' });
  expect(resultScore(null)).toEqual({ text: '½–½', w: '½', b: '½' });
});

test('the result is told from your side', () => {
  const head = (winner: 'w' | 'b' | null, you: 'w' | 'b') => endingText({ winner, reason: 'checkmate' }, you, 7).head;
  expect([head('w', 'w'), head('b', 'b')]).toEqual(['You won', 'You won']);
  expect([head('b', 'w'), head('w', 'b')]).toEqual(['You lost', 'You lost']);
  expect([head(null, 'w'), head(null, 'b')]).toEqual(['Draw', 'Draw']);
});

test('every way a game can end has its own reason', () => {
  const why = (reason: EndReason, halfMoves = 7) => endingText({ winner: null, reason }, 'w', halfMoves).why;
  expect(why('checkmate')).toBe('Checkmate on move 4');
  expect(why('resignation')).toBe('You resigned after 4 moves');
  expect(why('resignation', 2)).toBe('You resigned after 1 move');
  expect(why('stalemate')).toBe('Stalemate: no legal move left');
  expect(why('insufficient')).toBe('Too few pieces left to checkmate');
  expect(why('threefold')).toBe('The same position came up three times');
  expect(why('fifty')).toBe('50 moves without a capture or pawn move');
});

test('a date has the month as a word, so day and month cannot be mixed up', () => {
  expect(dateText(new Date(2026, 11, 3, 0, 5).getTime())).toBe('3 Dec 2026');
  expect(dateText(new Date(2026, 11, 3, 23, 55).getTime())).toBe('3 Dec 2026');
});
