import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { ChessRules } from '../../core/chessRules.ts';
import { START_EVALUATION } from '../../core/evaluation.ts';
import type { GameSession, GameState } from '../../core/gameSession.ts';
import type { GameSetup, MoveChoice } from '../../core/types.ts';
import { canUndo, yourLastMove } from '../../core/undoPolicy.ts';
import type { EvaluationService } from '../../engine/evaluation/evaluationService.ts';
import type { Autosave } from '../../storage/autosave.ts';
import { Board } from '../game/Board.tsx';
import { BoardSide } from '../game/BoardSide.tsx';
import { NewGame } from '../new-game/NewGame.tsx';
import { botName } from '../shared/words.ts';
import { EndGameQuestion, type Question } from './EndGameQuestion.tsx';
import { EvaluationBar } from './EvaluationBar.tsx';
import { GameControls } from './GameControls.tsx';
import { GamePanel } from './GamePanel.tsx';

const START = new ChessRules().position();

/** What is beside the board: the form for a new game, or the running game with its buttons or a question. */
type Panel = 'new game' | 'buttons' | Question;

/** The places where the focus can go on after a button. */
const FOCUS = {
  board: '.squares [tabindex="0"]',
  setup: '.setup input:checked',
  afterwards: '.controls .main',
} as const;

/** What just happened, for people who cannot see the board. */
function spoken({ you, level, turn, fen, moves, takenBack, check, ending }: GameState): string {
  // The paper beside the board says that you resigned.
  if (ending?.reason === 'resignation') return '';
  const next = ending ? '' : check ? ' You’re in check.' : ' Your move.';
  const undone = takenBack.at(-1);
  if (undone?.fen === fen) return `You took back ${undone.moves[0]?.san}.${next}`;
  const last = moves.at(-1);
  if (!last || turn !== you) return '';
  return `${botName(level)} played ${last.san}.${next}`;
}

interface PlayScreenProps {
  session: GameSession;
  autosave: Autosave;
  evaluation: EvaluationService;
}

export function PlayScreen({ session, autosave, evaluation }: PlayScreenProps) {
  const game = useSyncExternalStore(session.subscribe, session.getState);
  const isSaved = useSyncExternalStore(autosave.subscribe, autosave.works);
  const latestEvaluation = useSyncExternalStore(evaluation.subscribe, evaluation.getState);
  const [setup, setSetup] = useState<GameSetup>({ you: 'w', level: 'medium' });
  const [panel, setPanel] = useState<Panel>(game ? 'buttons' : 'new game');
  const screen = useRef<HTMLDivElement>(null);
  /** Where the focus goes after the next change, because the button that was used disappears with it. */
  const nextFocus = useRef<string | null>(null);

  const choosing = panel === 'new game' || !game;
  // While you choose, the board already shows how the new game will begin.
  const shown = choosing ? { ...START, ...setup, id: `new ${setup.you}`, moves: [] } : game;
  const status = choosing ? null : game.status;
  const { you, level, moves, check, ending } = shown;
  // There is only something to lose once you have made a move yourself.
  const running = game !== null && !game.ending && yourLastMove(game) >= 0;
  const asking = panel === 'resign' || panel === 'restart' ? panel : null;
  const question = running ? asking : null;

  useEffect(() => {
    // The bot may end the game while a question is open. Then there is nothing left to ask.
    if (asking && !question) show('buttons', FOCUS.afterwards);
    else if (nextFocus.current) {
      screen.current?.querySelector<HTMLElement>(nextFocus.current)?.focus({ preventScroll: true });
      nextFocus.current = null;
    }
  });

  function show(next: Panel, focus: string): void {
    setPanel(next);
    nextFocus.current = focus;
  }

  function openNewGame(): void {
    setSetup({ you, level });
    show('new game', FOCUS.setup);
  }

  function startGame(): void {
    session.start(setup);
    show('buttons', FOCUS.board);
  }

  function restart(): void {
    session.restart();
    show('buttons', FOCUS.board);
  }

  function resign(): void {
    session.resign();
    show('buttons', FOCUS.afterwards);
  }

  function undo(): void {
    session.undo();
    // The button keeps the focus while it can be used again.
    const now = session.getState();
    if (ending || !now || !canUndo(now)) show('buttons', FOCUS.board);
  }

  function retry(): void {
    session.retry();
    show('buttons', FOCUS.board);
  }

  /** Playing on also answers a question that is open. */
  function move(choice: MoveChoice): void {
    setPanel('buttons');
    session.play(choice);
  }

  return (
    <div className={choosing ? 'play choosing' : 'play'} ref={screen}>
      <BoardSide
        you={you}
        level={level}
        ending={ending}
        botState={
          status === 'bot' && (
            <span className="state wait">
              {check ? 'In check, thinking' : 'Thinking'}
              <span className="dots" aria-hidden="true">
                <i />
                <i />
                <i />
              </span>
            </span>
          )
        }
        yourState={
          status === 'you' && (
            <span className={check ? 'state alert' : 'state go'}>{check ? 'You’re in check' : 'Your move'}</span>
          )
        }
        bar={<EvaluationBar evaluation={choosing ? START_EVALUATION : latestEvaluation} ending={ending} bottom={you} />}
        spoken={choosing ? '' : spoken(game)}
      >
        <Board
          key={shown.id}
          position={shown}
          moves={moves}
          bottom={you}
          movable={status === 'you' ? you : null}
          onMove={move}
        />
      </BoardSide>
      {choosing ? (
        <NewGame
          setup={setup}
          onChange={setSetup}
          onStart={startGame}
          onKeep={running ? () => show('buttons', FOCUS.board) : undefined}
        />
      ) : (
        <GamePanel game={game} isSaved={isSaved}>
          {question ? (
            <EndGameQuestion
              question={question}
              onYes={question === 'resign' ? resign : restart}
              onKeep={() => show('buttons', `[data-asks="${question}"]`)}
            />
          ) : (
            <GameControls
              game={game}
              isSaved={isSaved}
              onUndo={undo}
              onResign={() => setPanel('resign')}
              onRestart={running ? () => setPanel('restart') : restart}
              onNewGame={openNewGame}
              onRetry={retry}
            />
          )}
        </GamePanel>
      )}
    </div>
  );
}
