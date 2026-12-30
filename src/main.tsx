import { type ReactNode, StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { GameSession } from './core/gameSession.ts';
import { startInBrowser } from './engine/browserEngine.ts';
import { EvaluationService } from './engine/evaluation/evaluationService.ts';
import { StockfishOpponent } from './engine/opponent/stockfishOpponent.ts';
import { StockfishClient } from './engine/stockfishClient.ts';
import { Autosave } from './storage/autosave.ts';
import { GameRepository } from './storage/gameRepository.ts';
import { takeGame } from './storage/onlyTab.ts';
import { App } from './ui/App.tsx';
import { OldVersionOpen, OpenElsewhere } from './ui/OtherTab.tsx';
import { Screens } from './ui/Screens.tsx';

const element = document.getElementById('root');
if (!element) throw new Error('index.html has no element with id "root"');
const root = createRoot(element);

function show(screen: ReactNode): void {
  root.render(<StrictMode>{screen}</StrictMode>);
}

const taken = await takeGame();
if (taken) {
  // Two copies of Stockfish: the bot holds back, the evaluation bar must not. This way neither waits for the other.
  const [botEngine, barEngine] = [new StockfishClient(startInBrowser), new StockfishClient(startInBrowser)];
  const session = new GameSession(new StockfishOpponent(botEngine));
  const games = new GameRepository(() =>
    show(
      <App>
        <OldVersionOpen />
      </App>,
    ),
  );
  try {
    const stored = await games.loadCurrent();
    if (stored) session.resume(stored);
  } catch (problem) {
    console.error('The stored game could not be opened:', problem);
  }
  const autosave = new Autosave(session, games.save);
  const evaluation = new EvaluationService(session, barEngine);
  show(<Screens session={session} autosave={autosave} evaluation={evaluation} games={games} />);
  await taken.lost;
  session.stop();
  evaluation.stop();
  botEngine.quit();
  barEngine.quit();
}
show(
  <App>
    <OpenElsewhere />
  </App>,
);
