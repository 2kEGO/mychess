import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { GameSession } from './core/gameSession.ts';
import { App } from './ui/App.tsx';

const root = document.getElementById('root');
if (!root) throw new Error('index.html has no element with id "root"');

createRoot(root).render(
  <StrictMode>
    <App session={new GameSession()} />
  </StrictMode>,
);
