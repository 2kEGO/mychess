import { Chess } from 'chess.js';
import type { MoveChoice, Promotion } from '../../src/core/types.ts';

/** Turns a written game like "e4 e5 Nf3" into the moves a player makes on the board. */
export function choices(game: string): MoveChoice[] {
  const chess = new Chess();
  return game
    .split(' ')
    .filter(Boolean)
    .map((san) => {
      const { from, to, promotion } = chess.move(san);
      return promotion ? { from, to, promotion: promotion as Promotion } : { from, to };
    });
}

/** Short legal games, one for every way a game can end by itself. */
export const GAMES = {
  whiteMates: 'e4 e5 Bc4 Nc6 Qh5 Nf6 Qxf7#',
  blackMates: 'f3 e5 g4 Qh4#',
  stalemate: 'e3 a5 Qh5 Ra6 Qxa5 h5 h4 Rah6 Qxc7 f6 Qxd7+ Kf7 Qxb7 Qd3 Qxb8 Qh7 Qxc8 Kg6 Qe6',
  threefold: 'Nf3 Nf6 Ng1 Ng8 Nf3 Nf6 Ng1 Ng8',
  /** Everything is captured until only the two kings are left. */
  insufficient:
    'Nh3 Nf6 c4 g6 Rg1 g5 Nxg5 Ng4 Nxh7 Nxf2 Kxf2 Rxh7 d4 Rxh2 Bh6 Bxh6 e3 Bxe3+ Kxe3 Rxg2 Bxg2 c6 Bxc6 dxc6 Ke4 Qxd4+ Qxd4 Na6 Qxa7 Rxa7 Rg8+ Kd7 Rxc8 Kxc8 b4 Nxb4 a3 Rxa3 Rxa3 e5 Kxe5 f5 Kxf5 Nd3 Rxd3 b6 Kg5 b5 cxb5 cxb5 Rb3 Kc7 Rxb5 Kc6 Kh4 Kxb5',
  /** A hundred half-moves by knights alone, never the same position three times. */
  fifty:
    'Na3 Na6 Nb1 Nc5 Na3 Nb3 Nb1 Nh6 Nf3 Ng4 Ng5 Na5 Nc3 Nc4 Nb1 Nh6 Nh3 Ne5 Ng1 Nhg4 Na3 Nc6 Nc4 Nce5 Nf3 Nf6 Na3 Nfg4 Nh4 Ne3 Ng6 N5c4 Nb1 Ne5 Nf4 N3g4 Nc3 Nh6 Nb1 Nc4 Ne6 Na5 Na3 Ng8 Nc5 Nh6 Na4 Nb3 Nc5 Ng8 Nb1 Nh6 Na6 Nf5 Nb8 Ng3 Nc6 Nf5 Nd4 Nh6 Na3 Nc5 Ndb5 Ng8 Nb1 Nb3 N5a3 Nf6 Nc3 Nd4 Nd5 Nb5 Ne3 Nh5 Ng4 Ng3 Nc4 Ne4 Na3 Nbd6 Ne3 Nf6 Ng4 Nc4 Nb5 Ne4 Ne3 Nc3 Nd5 Ne5 Nb6 Nc6 Nd4 Nd5 Ne6 Na5 Nc5 Nb3 Nc4 Nf4',
  /** Checkmate on exactly the half-move that would also make a draw by the 50-move rule. */
  mateAtFifty:
    'e4 f6 Nc3 g5 a3 Nc6 Nb1 Nb8 Nf3 Nh6 Nd4 Na6 Nf5 Nf7 Nd4 Nc5 Nb5 Na6 N1c3 Nd6 Nd5 Nb8 Nb6 Nc4 Na4 Ne3 Nc5 Nf5 Na6 Nd6 Nc5 Nc6 Nc3 Nb8 N5a4 Nf5 Nb5 Nd6 Nac3 Nf7 Na4 Ne5 Nac3 Ng6 Na2 Nf4 Nac3 Nd5 Nd4 Nb4 Nb1 Na2 Nc6 Nb4 Nc3 N8a6 Nb8 Nd5 Nb5 Nb6 Nd4 Nc4 Ne2 Nb6 Ng1 Nc5 Nf3 Nd5 Ne5 Ne3 Nec6 Nf5 Nd4 Ne6 Nb3 Neg7 Nc5 Nd4 Nc6 Nb3 Nb8 Ne6 Nba6 Na5 Nb3 Nc6 Nbc5 Ng7 Nb8 Ne6 Na4 Na5 Nc3 Nc5 Na6 Na4 Na2 Nc5 N6b4 Nab3 Nd5 Ne6 Nab4 Ned4 Qh5#',
};
