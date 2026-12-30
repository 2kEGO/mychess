import { isoDate } from '../../core/dates.ts';
import { toPgn } from '../../core/pgn.ts';
import type { FinishedGame } from '../../core/types.ts';
import { readBackup, restore, writeBackup } from '../../storage/backup.ts';
import type { GameRepository } from '../../storage/gameRepository.ts';
import { botName, LEVEL, outcomeText, restoredText } from '../shared/words.ts';

// Each of these does its work with a file and returns what to tell you about it.

/** Hands a file to the browser. That puts it into your downloads or asks where to save it, and does not say which. */
function download(name: string, text: string): void {
  const link = document.createElement('a');
  link.href = URL.createObjectURL(new Blob([text]));
  link.download = name;
  link.click();
  // The browser may still be reading it.
  setTimeout(() => URL.revokeObjectURL(link.href), 60_000);
}

export function exportPgn(game: FinishedGame): string {
  const { startedAt, level, ending, you } = game;
  const outcome = outcomeText(ending, you).head.toLowerCase();
  const name = `${isoDate(startedAt)} ${LEVEL[level]} ${outcome}.pgn`;
  download(name, toPgn(game, { you: 'You', bot: botName(level) }));
  return `${name} was sent to your downloads.`;
}

export async function backUp(stored: GameRepository): Promise<string> {
  try {
    const games = await stored.all();
    download(`Chess Academy backup ${isoDate(Date.now())}.json`, writeBackup(games));
    const count = games.length === 1 ? '1 game' : `${games.length} games`;
    return `Your backup with ${count} was sent to your downloads.`;
  } catch (problem) {
    console.error('The backup could not be made:', problem);
    return 'This browser can’t read your games, so there is no backup.';
  }
}

export async function restoreFrom(file: File, stored: GameRepository): Promise<string> {
  const games = readBackup(await file.text());
  if (!games) return 'This file isn’t a backup from Personal Chess Academy.';
  try {
    return restoredText(await restore(games, stored));
  } catch (problem) {
    console.error('The backup could not be restored:', problem);
    return 'This browser can’t save games, so nothing was restored.';
  }
}
