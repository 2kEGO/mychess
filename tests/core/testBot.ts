import { readMove } from '../../src/core/chessRules.ts';
import { GameSession, type GameState, type Opponent } from '../../src/core/gameSession.ts';
import type { BotProfile, Level, MoveChoice, Square } from '../../src/core/types.ts';

/** A bot that answers only when the test says so. */
export class TestBot implements Opponent {
  asked: { game: GameState; signal: AbortSignal }[] = [];
  /** A test may change this, as a new version of the app would. */
  depth = { easy: 1, medium: 2, hard: 3 };
  #answers: PromiseWithResolvers<MoveChoice>[] = [];

  profile(level: Level): BotProfile {
    return { depth: this.depth[level], candidates: 5, spread: 2, slip: 0, openings: false, replyAfter: 0 };
  }

  chooseMove(game: GameState, signal: AbortSignal): Promise<MoveChoice> {
    const answer = Promise.withResolvers<MoveChoice>();
    this.asked.push({ game, signal });
    this.#answers.push(answer);
    return answer.promise;
  }

  /** Answers a question of the session, normally the last one. The move is written like "e7e5". */
  async plays(move: string, question = this.#answers.length - 1): Promise<void> {
    this.#answers[question]?.resolve({ from: move.slice(0, 2) as Square, to: move.slice(2, 4) as Square });
    await settled();
  }

  async breaks(): Promise<void> {
    this.#answers.at(-1)?.reject(new Error('engine gone'));
    await settled();
  }
}

const settled = () => new Promise((resolve) => setTimeout(resolve));

/** A session with a test bot. */
export function setUp() {
  const bot = new TestBot();
  const session = new GameSession(bot);
  return {
    bot,
    session,
    /** Goes on with a written game like "e4 e5 Nf3": you make your moves, and the bot answers with the others. */
    async go(game: string): Promise<void> {
      for (const san of game.split(' ')) {
        const state = session.getState();
        if (!state) throw new Error('there is no game');
        const choice = readMove(state.fen, san);
        if (state.status === 'you') session.play(choice);
        else await bot.plays(choice.from + choice.to);
      }
    },
  };
}

/** The moves of the current game, as on a scoresheet. */
export function written(session: GameSession): string | undefined {
  return session
    .getState()
    ?.moves.map((move) => move.san)
    .join(' ');
}
