import type { GameSetup } from '../../core/types.ts';
import { PieceImage } from '../shared/PieceImage.tsx';
import { COLOUR, LEVEL } from '../shared/words.ts';

const COLOURS = [
  { you: 'w', note: 'You move first' },
  { you: 'b', note: 'The bot moves first' },
] as const;

const LEVELS = [
  { level: 'easy', note: 'A little below your level. Makes clear mistakes.' },
  { level: 'medium', note: 'Above your level. Punishes mistakes.' },
  { level: 'hard', note: 'Far above your level. Puts pressure on you from the start.' },
] as const;

interface NewGameProps {
  setup: GameSetup;
  onChange: (setup: GameSetup) => void;
  onStart: () => void;
  /** Goes back to the game that is still running. Left out when there is none. */
  onKeep?: (() => void) | undefined;
}

/** The panel where you choose your colour and your opponent. */
export function NewGame({ setup, onChange, onStart, onKeep }: NewGameProps) {
  return (
    <form
      className="side"
      onSubmit={(event) => {
        event.preventDefault();
        onStart();
      }}
    >
      <div className="sheet setup">
        <h1>New game</h1>
        <fieldset>
          <legend>Your colour</legend>
          <div className="colours">
            {COLOURS.map(({ you, note }) => (
              <label key={you} className="choice">
                <input
                  type="radio"
                  name="colour"
                  checked={setup.you === you}
                  onChange={() => onChange({ ...setup, you })}
                />
                <span className="face">
                  <span className={you === 'b' ? 'tile black' : 'tile'}>
                    <PieceImage code={`${you}K`} />
                  </span>
                  <b>{COLOUR[you]}</b>
                  <span>{note}</span>
                </span>
              </label>
            ))}
          </div>
        </fieldset>
        <fieldset>
          <legend>Opponent</legend>
          <div className="levels">
            {LEVELS.map(({ level, note }) => (
              <label key={level} className="choice">
                <input
                  type="radio"
                  name="level"
                  checked={setup.level === level}
                  onChange={() => onChange({ ...setup, level })}
                />
                <span className="face">
                  <b>{LEVEL[level]}</b>
                  <span>{note}</span>
                </span>
                <span className="mark" />
              </label>
            ))}
          </div>
        </fieldset>
      </div>
      <div className="controls">
        {onKeep && <p>Starting a new game ends the one you’re playing. It won’t be saved.</p>}
        <button type="submit" className={onKeep ? 'btn main half' : 'btn main'}>
          Start game
        </button>
        {onKeep && (
          <button type="button" className="btn half" onClick={onKeep}>
            Keep playing
          </button>
        )}
      </div>
    </form>
  );
}
