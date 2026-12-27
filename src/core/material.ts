/** What each piece is worth, in pawns. */
const WORTH: Record<string, number> = { p: 1, n: 3, b: 3, r: 5, q: 9 };

/** The letters of the pieces on the board: capitals for White. */
const letters = (fen: string): string[] => (fen.split(' ')[0] ?? '').match(/[a-z]/gi) ?? [];

/** How many pieces are on the board, kings included. */
export const pieceCount = (fen: string): number => letters(fen).length;

/** How many pawns the pieces of the side to move are worth more than those of the other side. */
export function materialAhead(fen: string): number {
  const white = letters(fen).reduce((sum, letter) => {
    const worth = WORTH[letter.toLowerCase()] ?? 0;
    return letter === letter.toLowerCase() ? sum - worth : sum + worth;
  }, 0);
  // Written this way around, an even position gives 0 and not -0.
  return fen.split(' ')[1] === 'w' ? white : 0 - white;
}
