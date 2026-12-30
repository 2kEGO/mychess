import { useCallback, useEffect, useState } from 'react';
import type { FinishedGame } from '../../core/types.ts';
import type { GameRepository } from '../../storage/gameRepository.ts';

/** How many games are read at a time. Nobody looks at a thousand games at once. */
const PART = 50;

export interface History {
  /** The newest games. */
  games: FinishedGame[];
  /** How many games there are in total. */
  total: number;
}

/** The history as it is stored, always up to date. It is null for a moment, until the browser has read it. */
export function useHistory(stored: GameRepository) {
  const [count, setCount] = useState(PART);
  const [history, setHistory] = useState<History | 'unreadable' | null>(null);

  useEffect(() => {
    let isWanted = true;
    const show = (found: History | 'unreadable') => isWanted && setHistory(found);
    const read = () =>
      stored.newest(count).then(show, (problem) => {
        console.error('The history could not be read:', problem);
        show('unreadable');
      });
    const stop = stored.subscribe(read);
    read();
    return () => {
      isWanted = false;
      stop();
    };
  }, [stored, count]);

  return { history, showMore: useCallback(() => setCount((count) => count + PART), []) };
}
