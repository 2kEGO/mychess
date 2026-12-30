import { describe, expect, test } from 'vitest';
import { ChessRules, playAll, readMove } from '../../src/core/chessRules.ts';
import type { MoveChoice } from '../../src/core/types.ts';
import { choices, GAMES } from './games.ts';

function rulesAfter(game: string): ChessRules {
  const rules = new ChessRules();
  for (const choice of choices(game)) expect(rules.play(choice), JSON.stringify(choice)).not.toBeNull();
  return rules;
}

/** Where the piece on this square can go. An x marks a capture. */
function targets(rules: ChessRules, from: string): string[] {
  const moves = rules.position().legalMoves.filter((move) => move.from === from);
  return [...new Set(moves.map((move) => (move.capture ? `x${move.to}` : move.to)))].sort();
}

const pieces = (rules: ChessRules) => rules.position().fen.split(' ')[0];

describe('moves', () => {
  test('a game starts with White to move and 20 legal moves', () => {
    const start = new ChessRules().position();
    expect(start.fen).toBe('rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1');
    expect(start.turn).toBe('w');
    expect(start.legalMoves).toHaveLength(20);
    expect(start.check).toBeNull();
    expect(start.ending).toBeNull();
  });

  test('a played move is written down as on a scoresheet, with the position after it', () => {
    const rules = new ChessRules();
    expect(rules.play({ from: 'g1', to: 'f3' })).toEqual({
      from: 'g1',
      to: 'f3',
      san: 'Nf3',
      fen: 'rnbqkbnr/pppppppp/8/8/8/5N2/PPPPPPPP/RNBQKB1R b KQkq - 1 1',
    });
    expect(rules.position().turn).toBe('b');
  });

  test('an illegal move is refused and changes nothing', () => {
    const rules = rulesAfter('e4 e5');
    const before = rules.position();
    expect(rules.play({ from: 'e4', to: 'e5' })).toBeNull();
    expect(rules.play({ from: 'd4', to: 'd5' })).toBeNull();
    expect(rules.position()).toEqual(before);
  });

  test('the side that is not to move cannot move', () => {
    expect(new ChessRules().play({ from: 'e7', to: 'e5' })).toBeNull();
  });

  test('captures are marked', () => {
    expect(targets(rulesAfter('e4 d5'), 'e4')).toEqual(['e5', 'xd5']);
  });

  test('a pinned piece cannot expose its own king', () => {
    expect(targets(rulesAfter('e4 e5 Nc3 Bb4 d3 a6'), 'c3')).toEqual([]);
  });

  test('in check, only moves that answer the check are legal', () => {
    const { check, legalMoves } = rulesAfter('e4 f5 Qh5+').position();
    expect(check).toBe('e8');
    expect(legalMoves).toEqual([{ from: 'g7', to: 'g6', capture: false }]);
  });
});

describe('castling', () => {
  test('kingside moves the king and the rook', () => {
    const rules = rulesAfter('e4 e5 Nf3 Nc6 Bc4 Bc5');
    expect(rules.play({ from: 'e1', to: 'g1' })?.san).toBe('O-O');
    expect(pieces(rules)).toBe('r1bqk1nr/pppp1ppp/2n5/2b1p3/2B1P3/5N2/PPPP1PPP/RNBQ1RK1');
  });

  test('queenside moves the king and the rook', () => {
    const rules = rulesAfter('d4 d5 Nf3 Nc6 g3 Bf5 Bg2 Qd7 O-O');
    expect(rules.play({ from: 'e8', to: 'c8' })?.san).toBe('O-O-O');
    expect(pieces(rules)).toBe('2kr1bnr/pppqpppp/2n5/3p1b2/3P4/5NP1/PPP1PPBP/RNBQ1RK1');
  });

  test('is not allowed across an attacked square', () => {
    expect(targets(rulesAfter('g3 b6 Bg2 Ba6 Nf3 Nf6 e3 e6'), 'e1')).toEqual([]);
  });

  test('is not allowed after the king has moved', () => {
    expect(targets(rulesAfter('e4 e5 Nf3 Nc6 Bc4 Bc5 Ke2 a6 Ke1 a5'), 'e1')).toEqual(['e2', 'f1']);
  });
});

describe('en passant', () => {
  test('takes the pawn that just moved two squares', () => {
    const rules = rulesAfter('e4 a6 e5 d5');
    expect(targets(rules, 'e5')).toEqual(['e6', 'xd6']);
    expect(rules.play({ from: 'e5', to: 'd6' })?.san).toBe('exd6');
    expect(pieces(rules)).toBe('rnbqkbnr/1pp1pppp/p2P4/8/8/8/PPPP1PPP/RNBQKBNR');
  });

  test('is only possible right away', () => {
    expect(targets(rulesAfter('e4 a6 e5 d5 Nf3 Nc6'), 'e5')).toEqual(['e6']);
  });
});

describe('promotion', () => {
  const readyToPromote = 'a4 b5 axb5 a6 bxa6 Bb7 axb7 Nc6';

  test('offers queen, rook, bishop and knight', () => {
    const moves = rulesAfter(readyToPromote).position().legalMoves;
    const offered = moves.filter((move) => move.from === 'b7' && move.to === 'a8').map((move) => move.promotion);
    expect(offered.sort()).toEqual(['b', 'n', 'q', 'r']);
  });

  test('is refused until a piece is chosen', () => {
    expect(rulesAfter(readyToPromote).play({ from: 'b7', to: 'a8' })).toBeNull();
  });

  test('puts the chosen piece on the board', () => {
    const rules = rulesAfter(readyToPromote);
    expect(rules.play({ from: 'b7', to: 'a8', promotion: 'n' })).toMatchObject({ san: 'bxa8=N', promotion: 'n' });
    expect(pieces(rules)).toBe('N2qkbnr/2pppppp/2n5/8/8/8/1PPPPPPP/RNBQKBNR');
  });
});

describe('a game that is set up from its moves', () => {
  test.each([
    ['castling, en passant and check', 'e4 e6 e5 d5 exd6 Nf6 Nf3 Be7 dxe7 Nc6 Bc4 a6 O-O a5 exd8=Q+'],
    ['a finished game', GAMES.stalemate],
    ['49 quiet moves', GAMES.fifty.split(' ').slice(0, 98).join(' ')],
  ])('stands where it stood after playing them: %s', (_, game) => {
    expect(new ChessRules(choices(game)).position()).toEqual(rulesAfter(game).position());
  });

  test('still counts the positions that came before', () => {
    const moves = choices(GAMES.threefold);
    const rules = new ChessRules(moves.slice(0, -1));
    expect(rules.position().ending).toBeNull();
    expect(rules.play(moves.at(-1) as MoveChoice)?.san).toBe('Ng8');
    expect(rules.position().ending?.reason).toBe('threefold');
  });

  test('is refused when one of the moves is not legal', () => {
    expect(() => new ChessRules([{ from: 'e2', to: 'e5' }])).toThrow();
  });
});

describe('a move from a scoresheet', () => {
  test.each([
    ['Nf3', 'e4 e5', { from: 'g1', to: 'f3' }],
    ['O-O', 'e4 e5 Nf3 Nc6 Bc4 Bc5', { from: 'e1', to: 'g1' }],
    ['bxa8=Q', 'a4 b5 axb5 a6 bxa6 Bb7 axb7 Nc6', { from: 'b7', to: 'a8', promotion: 'q' }],
  ])('%s is read as the move on the board', (san, game, move) => {
    const { fen } = rulesAfter(game).position();
    expect(readMove(fen, san)).toEqual(move);
  });
});

describe('a whole game at once', () => {
  test('is written down the same way as move by move', () => {
    const rules = new ChessRules();
    const moves = choices(GAMES.whiteMates).map((choice) => rules.play(choice));
    expect(playAll(choices(GAMES.whiteMates))).toEqual({ moves, ending: { winner: 'w', reason: 'checkmate' } });
    expect(playAll(choices('e4 e5')).ending).toBeNull();
  });

  test('can begin in any position', () => {
    const { fen } = rulesAfter('e4 e5 Bc4 Nc6 Qh5 Nf6').position();
    const { moves, ending } = playAll([{ from: 'h5', to: 'f7' }], fen);
    expect(moves.map(({ san }) => san)).toEqual(['Qxf7#']);
    expect(ending?.reason).toBe('checkmate');
  });

  test('is an error when a move is not legal, or when the position is none', () => {
    expect(() => playAll([{ from: 'e2', to: 'e5' }])).toThrow();
    expect(() => playAll([], 'nowhere')).toThrow();
  });
});

describe('the end of a game', () => {
  for (const [name, game, ending] of [
    ['checkmate by White', GAMES.whiteMates, { winner: 'w', reason: 'checkmate' }],
    ['checkmate by Black', GAMES.blackMates, { winner: 'b', reason: 'checkmate' }],
    ['stalemate', GAMES.stalemate, { winner: null, reason: 'stalemate' }],
    ['too few pieces to checkmate', GAMES.insufficient, { winner: null, reason: 'insufficient' }],
    ['the same position three times', GAMES.threefold, { winner: null, reason: 'threefold' }],
    ['50 moves without a capture or pawn move', GAMES.fifty, { winner: null, reason: 'fifty' }],
    ['checkmate on the last of those 50 moves', GAMES.mateAtFifty, { winner: 'w', reason: 'checkmate' }],
  ] as const) {
    test(`${name} ends the game, and only on the last move`, () => {
      const moves = game.split(' ');
      expect(rulesAfter(moves.slice(0, -1).join(' ')).position().ending).toBeNull();
      const rules = rulesAfter(game);
      expect(rules.position().ending).toEqual(ending);
      expect(rules.position().legalMoves).toEqual([]);
    });
  }

  test('nobody can move after a draw, even though pieces could still move', () => {
    expect(rulesAfter(GAMES.threefold).play({ from: 'e2', to: 'e4' })).toBeNull();
  });

  test('a pawn that jumped two squares does not make a position different if nobody could take it', () => {
    expect(rulesAfter('e4 e5 Nf3 Nf6 Ng1 Ng8 Nf3 Nf6 Ng1 Ng8').position().ending?.reason).toBe('threefold');
  });

  test('a position where en passant was possible is not the same as one where it no longer is', () => {
    expect(rulesAfter('e4 a6 e5 d5 Nf3 Nc6 Ng1 Nb8 Nf3 Nc6 Ng1 Nb8').position().ending).toBeNull();
  });
});
