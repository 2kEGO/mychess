import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { GameSession } from './core/gameSession.ts';
import { startInBrowser } from './engine/browserEngine.ts';
import { StockfishOpponent } from './engine/opponent/stockfishOpponent.ts';
import { StockfishClient } from './engine/stockfishClient.ts';
import { App } from './ui/App.tsx';

const root = document.getElementById('root');
if (!root) throw new Error('index.html has no element with id "root"');

const session = new GameSession(new StockfishOpponent(new StockfishClient(startInBrowser)));

createRoot(root).render(
  <StrictMode>
    <App session={session} />
  </StrictMode>,
);
