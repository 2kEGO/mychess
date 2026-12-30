import { Chess, type Move as PlayedMove } from 'chess.js';
import type { Ending, Move, MoveChoice, Position, Promotion } from './types.ts';

/** Reads a move from a scoresheet, like "Nf3", in the position where it is played. */
export function readMove(fen: string, san: string): MoveChoice {
  const { from, to, promotion } = new Chess(fen).move(san);
  return { from, to, ...(promotion && { promotion: promotion as Promotion }) };
}

function written({ from, to, promotion, san, after }: PlayedMove): Move {
  return { from, to, ...(promotion && { promotion: promotion as Promotion }), san, fen: after };
}

/** Checkmate comes first: a mating move wins even if it would also complete a draw. */
function endingOf(chess: Chess): Ending | null {
  if (chess.isCheckmate()) return { winner: chess.turn() === 'w' ? 'b' : 'w', reason: 'checkmate' };
  if (chess.isStalemate()) return { winner: null, reason: 'stalemate' };
  if (chess.isInsufficientMaterial()) return { winner: null, reason: 'insufficient' };
  if (chess.isThreefoldRepetition()) return { winner: null, reason: 'threefold' };
  if (chess.isDrawByFiftyMoves()) return { winner: null, reason: 'fifty' };
  return null;
}

/**
 * Plays moves one after the other, writes them down and says how they end the game. A move that is not legal is an
 * error, and so is a first position that is none.
 */
export function playAll(choices: readonly MoveChoice[], fen?: string): { moves: Move[]; ending: Ending | null } {
  const chess = new Chess(fen);
  const moves = choices.map(({ from, to, promotion }) => written(chess.move({ from, to, promotion })));
  return { moves, ending: endingOf(chess) };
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
    const move = written(this.#chess.move({ from, to, promotion }));
    this.#position = this.#read();
    return move;
  }

  #read(): Position {
    const chess = this.#chess;
    const turn = chess.turn();
    const ending = endingOf(chess);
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
}
