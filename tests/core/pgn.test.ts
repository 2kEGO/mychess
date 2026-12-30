import { Chess } from 'chess.js';
import { expect, test } from 'vitest';
import { toPgn } from '../../src/core/pgn.ts';
import { GAMES } from './games.ts';
import { finishedGame } from './records.ts';

const NAMES = { you: 'You', bot: 'Medium bot' };

/** Five minutes past midnight here, so another time zone would give another day. */
const startedAt = new Date(2026, 11, 3, 0, 5).getTime();

test('writes a game the way other chess programs expect it', () => {
  expect(toPgn(finishedGame(GAMES.whiteMates, { startedAt }), NAMES)).toBe(
    `[Event "Personal Chess Academy"]
[Site "?"]
[Date "2026.12.03"]
[Round "-"]
[White "You"]
[Black "Medium bot"]
[Result "1-0"]

1. e4 e5 2. Bc4 Nc6 3. Qh5 Nf6 4. Qxf7# 1-0
`,
  );
});

test('says who resigned, because that does not follow from the moves', () => {
  const pgn = toPgn(finishedGame('d4 d5 c4', { you: 'b', startedAt }), NAMES);
  expect(pgn).toContain('[White "Medium bot"]\n[Black "You"]\n[Result "1-0"]');
  expect(pgn).toContain('\n1. d4 d5 2. c4 { Black resigns. } 1-0\n');
});

for (const [name, written] of Object.entries(GAMES)) {
  test(`${name}: another program reads the same moves and the same result`, () => {
    const game = finishedGame(written);
    const pgn = toPgn(game, NAMES);
    const chess = new Chess();
    chess.loadPgn(pgn, { strict: true });
    expect(chess.history()).toEqual(written.split(' '));
    expect(chess.fen()).toBe(game.moves.at(-1)?.fen);
    const { winner } = game.ending;
    const result = winner === 'w' ? '1-0' : winner === 'b' ? '0-1' : '1/2-1/2';
    expect(chess.getHeaders()).toMatchObject({ White: 'You', Black: 'Medium bot', Result: result });
    expect(pgn.trimEnd().endsWith(` ${result}`)).toBe(true);
  });
}

test('keeps its lines short, as the standard asks', () => {
  const lines = toPgn(finishedGame(GAMES.fifty), NAMES).split('\n');
  expect(Math.max(...lines.map((line) => line.length))).toBeLessThan(80);
  expect(lines.length).toBeGreaterThan(14);
  expect(lines.filter((line) => line !== line.trim())).toEqual([]);
});
