import { expect, test } from 'vitest';
import { materialAhead, pieceCount } from '../../src/core/material.ts';

const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';

test('counts the pieces on the board, kings included', () => {
  expect(pieceCount(START)).toBe(32);
  expect(pieceCount('8/8/8/3k4/8/8/4Q3/4K3 w - - 0 1')).toBe(3);
});

test.each([
  ['nobody is ahead at the start', START, 0],
  ['a queen counts nine pawns', '8/8/8/3k4/8/8/4Q3/4K3 w - - 0 1', 9],
  ['it is seen from the side to move', '8/8/8/3k4/8/8/4Q3/4K3 b - - 0 1', -9],
  ['a rook is worth more than a bishop and a pawn', '8/8/8/3k4/2bp4/8/4R3/4K3 w - - 0 1', 1],
])('%s', (_, fen, pawns) => {
  expect(materialAhead(fen)).toBe(pawns);
});
