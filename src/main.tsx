import { type ReactNode, StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { GameSession } from './core/gameSession.ts';
import { startInBrowser } from './engine/browserEngine.ts';
import { StockfishOpponent } from './engine/opponent/stockfishOpponent.ts';
import { StockfishClient } from './engine/stockfishClient.ts';
import { Autosave } from './storage/autosave.ts';
import { GameRepository } from './storage/gameRepository.ts';
import { takeGame } from './storage/onlyTab.ts';
import { App } from './ui/App.tsx';
import { OpenElsewhere } from './ui/OpenElsewhere.tsx';
import { PlayScreen } from './ui/play/PlayScreen.tsx';

const element = document.getElementById('root');
if (!element) throw new Error('index.html has no element with id "root"');
const root = createRoot(element);

function show(screen: ReactNode): void {
  root.render(
    <StrictMode>
      <App>{screen}</App>
    </StrictMode>,
  );
}

const taken = await takeGame();
if (taken) {
  const stockfish = new StockfishClient(startInBrowser);
  const session = new GameSession(new StockfishOpponent(stockfish));
  const games = new GameRepository();
  try {
    const stored = await games.loadCurrent();
    if (stored) session.resume(stored);
  } catch (problem) {
    console.error('The stored game could not be opened:', problem);
  }
  const autosave = new Autosave(session, (game) => games.saveCurrent(game));
  show(<PlayScreen session={session} autosave={autosave} />);
  await taken.lost;
  session.stop();
  stockfish.quit();
}
show(<OpenElsewhere />);
