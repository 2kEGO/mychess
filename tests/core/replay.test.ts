import { expect, test } from 'vitest';
import { ChessRules } from '../../src/core/chessRules.ts';
import { positionAfter } from '../../src/core/replay.ts';
import { GAMES } from './games.ts';
import { finishedGame } from './records.ts';

for (const [name, written] of Object.entries(GAMES)) {
  test(`${name}: every position is the one that was played, and only the last one has the result`, () => {
    const game = finishedGame(written);
    for (let count = 0; count <= game.moves.length; count++) {
      const { fen, turn, check } = new ChessRules(game.moves.slice(0, count)).position();
      const ending = count === game.moves.length ? game.ending : null;
      expect(positionAfter(game, count)).toEqual({ fen, turn, check, legalMoves: [], ending });
    }
  });
}

test('a game that you resigned has its result after the last move', () => {
  const game = finishedGame('e4 e5 Nf3');
  expect(positionAfter(game, 3).ending).toEqual({ winner: 'b', reason: 'resignation' });
  expect(positionAfter(game, 2).ending).toBeNull();
});
