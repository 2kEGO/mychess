import type { MoveChoice, Promotion, Square } from '../core/types.ts';

/** Writes a move the way engines do: "e2e4", or "e7e8q" for a promotion. */
export function toUci({ from, to, promotion }: MoveChoice): string {
  return from + to + (promotion ?? '');
}

/** Reads a move that is written the way engines do. */
export function fromUci(move: string): MoveChoice {
  const promotion = move.slice(4);
  return {
    from: move.slice(0, 2) as Square,
    to: move.slice(2, 4) as Square,
    ...(promotion && { promotion: promotion as Promotion }),
  };
}
