import { useEffect, useRef } from 'react';
import type { GameState } from '../../core/gameSession.ts';
import { botName, COLOUR } from '../shared/words.ts';

/** Like a printed scoresheet, the paper has empty rows too. This many are enough for a very high screen. */
const PRINTED = Array.from({ length: 80 }, (_, i) => i + 1);

function showEnd(list: Element | null): void {
  list?.scrollTo({ top: list.scrollHeight });
}

/** The moves of the game as on a scoresheet: White in the left column, Black in the right one. */
export function MoveList({ moves, you, level, ending }: GameState) {
  const list = useRef<HTMLOListElement>(null);
  const count = moves.length;
  // While the game goes on, there is a place for the next move.
  const rows = Math.ceil((count + (ending ? 0 : 1)) / 2);

  // biome-ignore lint/correctness/useExhaustiveDependencies: every new move is a reason to go to the end
  useEffect(() => showEnd(list.current), [count]);

  useEffect(() => {
    // The list gets lower in a smaller window, and when a message appears above it.
    const watcher = new ResizeObserver(() => showEnd(list.current));
    if (list.current) watcher.observe(list.current);
    return () => watcher.disconnect();
  }, []);

  const cell = (index: number) => {
    const isNext = index === count && !ending;
    return (
      <span className={isNext ? 'mv next' : 'mv'} aria-current={index === count - 1 || undefined}>
        {moves[index]?.san}
      </span>
    );
  };

  return (
    <>
      <div className="cols heads">
        <div />
        {(['w', 'b'] as const).map((side) => (
          <div key={side}>
            <span>{COLOUR[side]}</span>
            <b>{side === you ? 'You' : botName(level)}</b>
          </div>
        ))}
      </div>
      <div className="moves">
        <ol ref={list} aria-label="Moves">
          {Array.from({ length: rows }, (_, row) => row).map((row) => (
            <li key={row} className="cols">
              <span className="n">{row + 1}</span>
              {cell(row * 2)}
              {cell(row * 2 + 1)}
            </li>
          ))}
          <li className="empty" aria-hidden="true">
            {PRINTED.slice(rows).map((number) => (
              <div key={number} className="cols">
                <span className="n">{number}</span>
                <span />
                <span />
              </div>
            ))}
          </li>
        </ol>
      </div>
    </>
  );
}
