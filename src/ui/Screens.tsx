import { Activity, useEffect, useState, useSyncExternalStore } from 'react';
import type { GameSession } from '../core/gameSession.ts';
import type { EvaluationService } from '../engine/evaluation/evaluationService.ts';
import type { Autosave } from '../storage/autosave.ts';
import type { GameRepository } from '../storage/gameRepository.ts';
import { App } from './App.tsx';
import { type Page, pageAt, useAddress } from './address.ts';
import { HistoryScreen } from './history/HistoryScreen.tsx';
import { ReplayScreen } from './history/ReplayScreen.tsx';
import { useHistory } from './history/useHistory.ts';
import { PlayScreen } from './play/PlayScreen.tsx';

/** How long a message stays, in milliseconds. */
const MESSAGE = 7000;

interface ScreensProps {
  session: GameSession;
  autosave: Autosave;
  evaluation: EvaluationService;
  games: GameRepository;
}

/** Everything the menu leads to. A screen that you leave is only hidden, so you find it again as it was. */
export function Screens({ session, autosave, evaluation, games }: ScreensProps) {
  const address = useAddress();
  const page = pageAt(address);
  const { history, showMore } = useHistory(games);
  const isPlaying = useSyncExternalStore(session.subscribe, () => session.getState()?.ending === null);
  const [message, setMessage] = useState<{ text: string } | null>(null);
  const say = (text: string) => setMessage({ text });

  useEffect(() => {
    if (!message) return;
    const end = setTimeout(() => setMessage(null), MESSAGE);
    return () => clearTimeout(end);
  }, [message]);

  const mode = (name: Page['name']) => (page.name === name ? 'visible' : 'hidden');
  return (
    <App address={address}>
      <Activity mode={mode('play')}>
        <PlayScreen session={session} autosave={autosave} evaluation={evaluation} />
      </Activity>
      <Activity mode={mode('history')}>
        <HistoryScreen history={history} stored={games} isPlaying={isPlaying} onMore={showMore} say={say} />
      </Activity>
      {page.name === 'replay' && <ReplayScreen key={page.id} id={page.id} stored={games} say={say} />}
      {/* Always there, because screen readers only notice a change inside something they know already. */}
      <p className="message" aria-live="polite">
        {message?.text}
      </p>
    </App>
  );
}
