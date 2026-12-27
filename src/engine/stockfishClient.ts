/** A running copy of the engine program. It takes commands and answers in lines of text. */
export interface EngineProgram {
  send(command: string): void;
  quit(): void;
}

/** Starts the engine program, and passes on every line it says and any problem that stops it. */
export type StartEngine = (onLine: (line: string) => void, onProblem: (problem: Error) => void) => EngineProgram;

/** Seen from the side to move: hundredths of a pawn, or in how many moves it gives (or gets, below zero) checkmate. */
export type Score = { cp: number } | { mate: number };

export interface ScoredMove {
  /** Written the way engines do: "e2e4", or "e7e8q" for a promotion. */
  move: string;
  score: Score;
}

export interface Question {
  /** All moves since the start of the game. */
  moves: readonly string[];
  /** How many half-moves to look ahead. */
  depth: number;
  /** How many of the best moves to score. */
  candidates?: number;
  /** How long to think at most, in milliseconds. The engine then answers with what it has found. */
  atMost?: number;
  /** Plays on purpose like a player with this rating. Without it, the engine plays as well as it can. */
  elo?: number;
  signal?: AbortSignal;
}

export interface Answer {
  /** The move the engine would play. */
  best: string;
  /** The scored moves, the best one first. */
  lines: ScoredMove[];
}

/** An engine that stays silent for this long, in milliseconds, is broken. */
const PATIENCE = 10_000;

/** Talks to one copy of Stockfish in UCI, the text language of chess engines. */
export class StockfishClient {
  readonly #start: StartEngine;
  #conversation: Conversation | null = null;
  #queue: Promise<unknown> = Promise.resolve();

  constructor(start: StartEngine) {
    this.#start = start;
  }

  /** Looks for the best moves. Questions are answered one after the other. */
  search(question: Question): Promise<Answer> {
    const answer = this.#queue.then(() => this.#search(question));
    this.#queue = answer.catch(() => {});
    return answer;
  }

  /** Stops the engine program. The next question starts it again. */
  quit(): void {
    this.#conversation?.end(new Error('the engine was stopped'));
  }

  async #search({ moves, depth, candidates = 1, atMost, elo, signal }: Question): Promise<Answer> {
    signal?.throwIfAborted();
    // The engine starts with the first question, and again after a problem.
    if (!this.#conversation || this.#conversation.ended) {
      this.#conversation = new Conversation(this.#start);
      await this.#conversation.ask(['uci'], /^uciok/);
    }
    const engine = this.#conversation;
    const settings = {
      Hash: 16,
      MultiPV: candidates,
      UCI_LimitStrength: elo !== undefined,
      ...(elo !== undefined && { UCI_Elo: elo }),
    };
    const commands = Object.entries(settings).map(([name, value]) => `setoption name ${name} value ${value}`);
    // "ucinewgame" makes it forget earlier searches, so the same question always gets the same kind of answer.
    await engine.ask([...commands, 'ucinewgame', 'isready'], /^readyok/);
    signal?.throwIfAborted();

    const stop = () => engine.send('stop');
    signal?.addEventListener('abort', stop);
    try {
      const limit = atMost === undefined ? `depth ${depth}` : `depth ${depth} movetime ${atMost}`;
      const said = await engine.ask([`position startpos moves ${moves.join(' ')}`, `go ${limit}`], /^bestmove/);
      signal?.throwIfAborted();
      return readAnswer(said);
    } finally {
      signal?.removeEventListener('abort', stop);
    }
  }
}

/** One engine program from start to end, and the answer that is being read from it. */
class Conversation {
  readonly #program: EngineProgram;
  #reading: { lines: string[]; last: RegExp; answer: PromiseWithResolvers<string[]> } | null = null;
  ended = false;

  constructor(start: StartEngine) {
    this.#program = start(
      (line) => this.#read(line),
      (problem) => this.end(problem),
    );
  }

  send(command: string): void {
    if (!this.ended) this.#program.send(command);
  }

  /** Sends commands and gives back everything the engine says, up to the line that ends its answer. */
  async ask(commands: readonly string[], last: RegExp): Promise<string[]> {
    const answer = Promise.withResolvers<string[]>();
    this.#reading = { lines: [], last, answer };
    const timer = setTimeout(() => this.end(new Error('the engine gives no answer')), PATIENCE);
    for (const command of commands) this.send(command);
    return answer.promise.finally(() => clearTimeout(timer));
  }

  end(problem: Error): void {
    if (this.ended) return;
    this.ended = true;
    this.#program.quit();
    this.#reading?.answer.reject(problem);
  }

  #read(line: string): void {
    const reading = this.#reading;
    if (!reading) return;
    reading.lines.push(line);
    if (!reading.last.test(line)) return;
    this.#reading = null;
    reading.answer.resolve(reading.lines);
  }
}

const SCORE = /^info depth \d+ .*\bmultipv (\d+) score (cp|mate) (-?\d+) .*\bpv (\S+)/;

function readAnswer(said: readonly string[]): Answer {
  // The engine repeats its list at every depth, so the last score for each place in the list counts.
  const lines = new Map<number, ScoredMove>();
  for (const line of said) {
    const [, place, kind, value, move] = line.match(SCORE) ?? [];
    if (move)
      lines.set(Number(place), { move, score: kind === 'cp' ? { cp: Number(value) } : { mate: Number(value) } });
  }
  return {
    best: said.at(-1)?.split(' ')[1] ?? '',
    lines: [...lines].sort(([a], [b]) => a - b).map(([, line]) => line),
  };
}
