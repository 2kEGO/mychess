import { expect, type Locator, type Page } from '@playwright/test';
import { Chess } from 'chess.js';
import { choices } from '../../core/games.ts';

export function square(page: Page, name: string): Locator {
  return page.locator(`[data-square="${name}"]`);
}

interface Setup {
  you?: 'White' | 'Black';
  level?: 'Easy' | 'Medium' | 'Hard';
}

/** Makes the choices in the New game panel, which must be open, and starts the game. */
export async function startGame(page: Page, { you, level }: Setup = {}): Promise<void> {
  for (const choice of [you, level]) if (choice) await page.getByRole('radio', { name: choice }).check();
  await page.getByRole('button', { name: 'Start game' }).click();
}

/** Puts an engine in place of Stockfish that knows only this written game. In any other position it thinks for ever. */
export async function replaceEngine(page: Page, game: string): Promise<void> {
  const known = choices(game).map(({ from, to, promotion = '' }) => from + to + promotion);
  const engine = `
    const known = ${JSON.stringify(known)};
    let played = [];
    onmessage = ({ data }) => {
      const [command, ...words] = data.split(' ').filter(Boolean);
      if (command === 'uci') postMessage('uciok');
      if (command === 'isready') postMessage('readyok');
      if (command === 'position') played = words.slice(2);
      if (command === 'stop') postMessage('bestmove 0000');
      const next = known[played.length];
      if (command === 'go' && next && known.slice(0, played.length).join() === played.join()) {
        postMessage('info depth 1 multipv 1 score cp 0 nodes 1 pv ' + next);
        postMessage('bestmove ' + next);
      }
    };`;
  // For all tabs, so a test can close one and go on in another.
  await page
    .context()
    .route('**/engine/*.js', (route) => route.fulfill({ contentType: 'text/javascript', body: engine }));
}

/**
 * Opens the app and plays a written game like "e4 e5 Nf3", so a test can start from any position. You play one side
 * and the bot the other. `next` is how the game goes on during the test: without it, the bot keeps thinking.
 * The bot is the Easy one, because it asks the engine for every move. The others start with openings of their own.
 */
export async function openGame(
  page: Page,
  game = '',
  { next = '', ...setup }: Omit<Setup, 'level'> & { next?: string } = {},
) {
  await replaceEngine(page, `${game} ${next}`);
  // Pieces jump instead of gliding while the game is set up, which saves time. The test itself sees them glide.
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  await startGame(page, { ...setup, level: 'Easy' });
  const chess = new Chess();
  for (const san of game.split(' ').filter(Boolean)) {
    const { color, from, to } = chess.move(san);
    if (color === (setup.you === 'Black' ? 'b' : 'w')) {
      await square(page, from).click();
      await square(page, to).click();
    } else {
      await page.locator(`[data-piece^="${color}"][data-at="${to}"]`).waitFor();
    }
  }
  await expectPieces(page, game);
  await page.emulateMedia({ reducedMotion: null });
}

/** Checks that every piece is drawn where it belongs after this game. */
export async function expectPieces(page: Page, game: string): Promise<void> {
  const chess = new Chess();
  for (const san of game.split(' ').filter(Boolean)) chess.move(san);
  await expect
    .poll(() => drawnPieces(page), { message: `pieces after "${game}"`, intervals: [20, 50, 100, 250] })
    .toBe(chess.fen().split(' ')[0]);
}

/**
 * The pieces as they are drawn on the screen, written like the first part of a FEN.
 * A piece that is invisible is left out, and one that is not in the middle of a square is written as a question mark.
 */
export function drawnPieces(page: Page): Promise<string> {
  return page.evaluate(() => {
    const drawn = new Map<string, string>();
    for (const picture of document.querySelectorAll('[data-piece] img')) {
      if (!picture.checkVisibility({ opacityProperty: true, visibilityProperty: true })) continue;
      const middle = (element: Element) => {
        const { left, top, width, height } = element.getBoundingClientRect();
        return [left + width / 2, top + height / 2] as const;
      };
      const [x, y] = middle(picture);
      const under = document.elementsFromPoint(x, y).find((element) => element.matches('[data-square]'));
      const name = under?.getAttribute('data-square') ?? 'beside the board';
      const [squareX, squareY] = under ? middle(under) : [0, 0];
      const code = picture.closest('[data-piece]')?.getAttribute('data-piece') ?? '';
      const letter = code.startsWith('w') ? code.slice(1) : code.slice(1).toLowerCase();
      drawn.set(name, (drawn.get(name) ?? '') + (Math.hypot(x - squareX, y - squareY) < 1.5 ? letter : '?'));
    }
    const row = (rank: string) => [...'abcdefgh'].map((file) => drawn.get(file + rank) ?? '1').join('');
    return [...'87654321'].map((rank) => row(rank).replace(/1+/g, (gap) => String(gap.length))).join('/');
  });
}

/** The squares marked as legal moves, in alphabetical order. */
export function marked(page: Page): Promise<string[]> {
  return page
    .getByRole('group', { name: 'Chessboard' })
    .getByRole('button', { name: /legal move/ })
    .evaluateAll((buttons) => buttons.map((button) => (button.getAttribute('aria-label') ?? '').slice(0, 2)).sort());
}

export async function centre(page: Page, name: string): Promise<{ x: number; y: number }> {
  const box = await square(page, name).boundingBox();
  if (!box) throw new Error(`square ${name} is not on the screen`);
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
}

/** Picks a piece up with the mouse and moves it, without letting go. */
export async function lift(page: Page, from: string, to: { x: number; y: number }): Promise<void> {
  const start = await centre(page, from);
  await page.mouse.move(start.x, start.y);
  await page.mouse.down();
  await page.mouse.move(to.x, to.y, { steps: 6 });
}

export async function drag(page: Page, from: string, to: string): Promise<void> {
  await lift(page, from, await centre(page, to));
  await page.mouse.up();
}

/** The colour a square is drawn in. */
export function background(page: Page, name: string): Promise<string> {
  return square(page, name).evaluate((element) => {
    const { backgroundColor, backgroundImage } = getComputedStyle(element);
    return `${backgroundColor} ${backgroundImage}`;
  });
}
