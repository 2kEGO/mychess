import { Chess } from 'chess.js';
import type { Ending, Move, MoveChoice, Position, Promotion } from './types.ts';

/** Reads a move from a scoresheet, like "Nf3", in the position where it is played. */
export function readMove(fen: string, san: string): MoveChoice {
  const { from, to, promotion } = new Chess(fen).move(san);
  return { from, to, ...(promotion && { promotion: promotion as Promotion }) };
}

/** The rules of chess. The only file that knows the chess.js library. */
export class ChessRules {
  readonly #chess = new Chess();
  #position: Position;

  /** Starts a game, or sets one up from its moves. A move that is not legal is an error. */
  constructor(moves: readonly MoveChoice[] = []) {
    // All the moves first: reading the position after each of them would take half a second in a very long game.
    for (const move of moves) this.#chess.move(move);
    this.#position = this.#read();
  }

  position(): Position {
    return this.#position;
  }

  /** Plays a move, or returns null when it is not legal. A promotion is only legal with a chosen piece. */
  play({ from, to, promotion }: MoveChoice): Move | null {
    const legal = this.#position.legalMoves.some(
      (move) => move.from === from && move.to === to && move.promotion === promotion,
    );
    if (!legal) return null;
    const { san, after } = this.#chess.move({ from, to, promotion });
    this.#position = this.#read();
    return { from, to, ...(promotion && { promotion }), san, fen: after };
  }

  #read(): Position {
    const chess = this.#chess;
    const turn = chess.turn();
    const ending = this.#ending();
    return {
      fen: chess.fen(),
      turn,
      check: (chess.inCheck() && chess.findPiece({ type: 'k', color: turn })[0]) || null,
      legalMoves: ending
        ? []
        : chess.moves({ verbose: true }).map((move) => ({
            from: move.from,
            to: move.to,
            capture: move.isCapture() || move.isEnPassant(),
            ...(move.promotion && { promotion: move.promotion as Promotion }),
          })),
      ending,
    };
  }

  /** Checkmate comes first: a mating move wins even if it would also complete a draw. */
  #ending(): Ending | null {
    const chess = this.#chess;
    if (chess.isCheckmate()) return { winner: chess.turn() === 'w' ? 'b' : 'w', reason: 'checkmate' };
    if (chess.isStalemate()) return { winner: null, reason: 'stalemate' };
    if (chess.isInsufficientMaterial()) return { winner: null, reason: 'insufficient' };
    if (chess.isThreefoldRepetition()) return { winner: null, reason: 'threefold' };
    if (chess.isDrawByFiftyMoves()) return { winner: null, reason: 'fifty' };
    return null;
  }
}
