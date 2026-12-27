import { Chess } from 'chess.js';
import { describe, expect, test } from 'vitest';
import { ChessRules } from '../../src/core/chessRules.ts';
import { type PlacedPiece, piecesAfter } from '../../src/core/pieces.ts';
import type { Move } from '../../src/core/types.ts';
import { choices, GAMES } from './games.ts';

function played(game: string): Move[] {
  const rules = new ChessRules();
  return choices(game).map((choice) => rules.play(choice) as Move);
}

/** Writes the pieces like the first part of a FEN, to compare them with the rules library. */
function written(pieces: PlacedPiece[]): string {
  const on = new Map(pieces.map(({ square, code }) => [square as string, code]));
  const letter = (code = '') => (code.startsWith('w') ? code.slice(1) : code.slice(1).toLowerCase()) || '1';
  return [...'87654321']
    .map((rank) => [...'abcdefgh'].map((file) => letter(on.get(file + rank))).join(''))
    .join('/')
    .replace(/1+/g, (gap) => String(gap.length));
}

const find = (pieces: PlacedPiece[], id: string) => pieces.find((piece) => piece.id === id);

describe('pieces that keep their identity', () => {
  test('a game starts with 32 pieces, each named after its first square', () => {
    const pieces = piecesAfter([]);
    expect(pieces).toHaveLength(32);
    expect(written(pieces)).toBe('rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR');
    expect(pieces.every(({ id, square }) => id === square)).toBe(true);
  });

  test('a piece is still the same piece after it moved', () => {
    expect(find(piecesAfter(played('Nf3 Nf6 Ne5')), 'g1')).toEqual({ id: 'g1', code: 'wN', square: 'e5' });
  });

  test('castling moves the rook as well', () => {
    const pieces = piecesAfter(played('e4 e5 Nf3 Nc6 Bc4 Bc5 O-O'));
    expect(find(pieces, 'e1')?.square).toBe('g1');
    expect(find(pieces, 'h1')?.square).toBe('f1');
  });

  test('en passant removes the pawn that was passed', () => {
    const pieces = piecesAfter(played('e4 a6 e5 d5 exd6'));
    expect(find(pieces, 'e2')?.square).toBe('d6');
    expect(find(pieces, 'd7')).toBeUndefined();
  });

  test('a promoted pawn changes into the chosen piece', () => {
    const pieces = piecesAfter(played('a4 b5 axb5 a6 bxa6 Bb7 axb7 Nc6 bxa8=N'));
    expect(find(pieces, 'a2')).toEqual({ id: 'a2', code: 'wN', square: 'a8' });
    expect(find(pieces, 'a8')).toBeUndefined();
  });

  test('the order never changes, so nothing on the screen has to be rebuilt', () => {
    const order = piecesAfter([]).map(({ id }) => id);
    const later = piecesAfter(played(GAMES.stalemate)).map(({ id }) => id);
    expect(later).toEqual(order.filter((id) => later.includes(id)));
  });

  test('always agrees with the rules library, move by move, in many different games', () => {
    let seed = 7;
    const random = (limit: number) => {
      seed = (seed * 1664525 + 1013904223) % 2 ** 32;
      return Math.floor((seed / 2 ** 32) * limit);
    };
    // Castling, en passant and promotion are rare in random games, so they are played whenever they are possible.
    const special = (chess: Chess) => [
      ...chess.moves({ piece: 'k' }).filter((san) => san.startsWith('O-O')),
      ...chess
        .moves({ piece: 'p', verbose: true })
        .filter((move) => move.isEnPassant() || move.promotion)
        .map((move) => move.san),
    ];
    const seen = { castling: 0, enPassant: 0, promotion: 0 };
    for (let game = 0; game < 20; game++) {
      const chess = new Chess();
      const moves: Move[] = [];
      while (!chess.isGameOver() && moves.length < 160) {
        const rare = special(chess);
        const options = rare.length ? rare : chess.moves();
        const move = chess.move(options[random(options.length)] as string);
        moves.push({
          from: move.from,
          to: move.to,
          promotion: move.promotion as Move['promotion'],
          san: move.san,
          fen: move.after,
        });
        if (move.isKingsideCastle() || move.isQueensideCastle()) seen.castling++;
        if (move.isEnPassant()) seen.enPassant++;
        if (move.promotion) seen.promotion++;
      }
      for (let count = 0; count <= moves.length; count += 5) {
        const expected = (count ? (moves[count - 1] as Move).fen : new Chess().fen()).split(' ')[0];
        expect(written(piecesAfter(moves.slice(0, count)))).toBe(expected);
      }
    }
    // Otherwise the comparison would say nothing about the special moves.
    expect(Math.min(...Object.values(seen))).toBeGreaterThan(5);
  });
});
