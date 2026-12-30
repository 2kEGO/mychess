import { isoDate } from './dates.ts';
import type { FinishedGame } from './types.ts';

/** The standard says that lines should be shorter than 80 characters. */
const LINE = 79;

const COLOUR = { w: 'White', b: 'Black' } as const;

function inShortLines(words: readonly string[]): string {
  const lines = [''];
  for (const word of words) {
    const line = lines.at(-1);
    if (!line) lines[lines.length - 1] = word;
    else if (line.length + 1 + word.length <= LINE) lines[lines.length - 1] = `${line} ${word}`;
    else lines.push(word);
  }
  return lines.join('\n');
}

/** Writes a game in PGN, the standard format for chess games. Other chess programs and websites can read it. */
export function toPgn(game: FinishedGame, names: { you: string; bot: string }): string {
  const { you, startedAt, moves, ending } = game;
  const result = ending.winner === 'w' ? '1-0' : ending.winner === 'b' ? '0-1' : '1/2-1/2';
  const tags = {
    Event: 'Personal Chess Academy',
    Site: '?',
    Date: isoDate(startedAt).replaceAll('-', '.'),
    Round: '-',
    White: you === 'w' ? names.you : names.bot,
    Black: you === 'b' ? names.you : names.bot,
    Result: result,
  };
  const head = Object.entries(tags).map(([name, value]) => `[${name} "${value}"]`);
  const words = moves.flatMap(({ san }, i) => (i % 2 ? [san] : [`${i / 2 + 1}.`, san]));
  // Every other ending follows from the moves.
  if (ending.reason === 'resignation') words.push('{', COLOUR[you], 'resigns.', '}');
  return `${head.join('\n')}\n\n${inShortLines([...words, result])}\n`;
}
