import type { Page } from '@playwright/test';
import { expect, test } from './helpers/app.ts';
import { centre, drag, expectPieces, lift, openGame, startGame } from './helpers/board.ts';
import { textContrast } from './helpers/contrast.ts';
import { storedGame } from './helpers/stored.ts';

const bar = (page: Page) => page.getByRole('meter', { name: 'Evaluation' });
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
const yourMove = (page: Page) => page.getByText('Your move', { exact: true });

/** Where White's part of the bar and the number are drawn, in percent of the bar from its top. */
function drawn(page: Page): Promise<{ white: [number, number]; number: number }> {
  return bar(page).evaluate((element) => {
    const whole = element.getBoundingClientRect();
    const part = (y: number) => Math.round((100 * (y - whole.top)) / whole.height);
    const white = element.querySelector('.white')?.getBoundingClientRect() ?? whole;
    const number = element.querySelector('b')?.getBoundingClientRect() ?? whole;
    return { white: [part(white.top), part(white.bottom)], number: part((number.top + number.bottom) / 2) };
  });
}

test('is there from the first screen on, and does not move the board when the game starts', async ({ page }) => {
  await page.goto('/');
  await expect(bar(page)).toHaveText('+0.3');
  const before = await centre(page, 'e4');
  await startGame(page, { level: 'Easy' });
  await expect(bar(page)).toHaveText('+0.3');
  expect(await centre(page, 'e4')).toEqual(before);
});

test('changes after your move, and again after the answer of the bot', async ({ page }) => {
  await openGame(page, '', { next: 'e4 e5', scores: { 1: 'cp 120', 2: 'cp -250' } });
  await drag(page, 'e2', 'e4');
  await expect(bar(page)).toHaveText('+1.2');
  await expect(bar(page)).toHaveAttribute('aria-valuetext', 'White is better by 1.2');
  await expectPieces(page, 'e4 e5');
  await expect(bar(page)).toHaveText('−2.5');
  await expect(bar(page)).toHaveAttribute('aria-valuetext', 'Black is better by 2.5');
});

test.describe('your side of the bar is at the bottom, like your side of the board', () => {
  for (const [you, score, label, white, number] of [
    ['White', 'cp 300', '+3.0', [25, 100], 'bottom'],
    ['White', 'cp -300', '−3.0', [75, 100], 'top'],
    // The bar turns, the plus and minus do not: minus still means that Black is better.
    ['Black', 'cp 300', '+3.0', [0, 75], 'top'],
    ['Black', 'cp -300', '−3.0', [0, 25], 'bottom'],
    ['White', 'mate 3', 'M3', [0, 100], 'bottom'],
    ['White', 'mate -3', '−M3', [100, 100], 'top'],
    ['Black', 'mate 3', 'M3', [0, 100], 'top'],
    ['Black', 'mate -3', '−M3', [0, 0], 'bottom'],
  ] as const) {
    test(`with ${you}, at ${label}`, async ({ page }) => {
      const game = you === 'White' ? 'e4 e5' : 'e4';
      await openGame(page, game, { you, scores: { [you === 'White' ? 2 : 1]: score } });
      await expect(bar(page)).toHaveText(label);
      await expect.poll(async () => (await drawn(page)).white).toEqual(white);
      const at = (await drawn(page)).number;
      if (number === 'top') expect(at).toBeLessThan(5);
      else expect(at).toBeGreaterThan(95);
    });
  }
});

test.describe('after the game, shows the result', () => {
  for (const [name, game, label] of [
    ['a win of White', 'e4 e5 Bc4 Nc6 Qh5 Nf6 Qxf7#', '1–0'],
    ['a win of Black', 'f3 e5 g4 Qh4#', '0–1'],
    ['a draw', 'Nf3 Nf6 Ng1 Ng8 Nf3 Nf6 Ng1 Ng8', '½–½'],
  ] as const) {
    test(name, async ({ page }) => {
      await openGame(page, game);
      await expect(bar(page)).toHaveText(label);
    });
  }

  test('also when you resign, and undoing the end of a game brings the evaluation back', async ({ page }) => {
    await openGame(page, 'f3 e5 g4 Qh4#', { scores: { 2: 'cp -70' } });
    await expect(bar(page)).toHaveText('0–1');
    await button(page, 'Undo move').click();
    await expect(bar(page)).toHaveText('−0.7');
    await button(page, 'Resign').click();
    await button(page, 'Resign').click();
    await expect(bar(page)).toHaveText('0–1');
  });
});

test('goes back with every move that you take back', async ({ page }) => {
  await openGame(page, 'e4 e5 Nf3 Nc6', { scores: { 2: 'cp 40', 4: 'cp -310' } });
  await expect(bar(page)).toHaveText('−3.1');
  await button(page, 'Undo move').click();
  await expect(bar(page)).toHaveText('+0.4');
  await button(page, 'Undo move').click();
  await expect(bar(page)).toHaveText('+0.3');
});

test('while you choose a new game, belongs to the board that you see', async ({ page }) => {
  await openGame(page, 'e4 e5', { scores: { 2: 'cp -310' } });
  await expect(bar(page)).toHaveText('−3.1');
  await button(page, 'New game').click();
  await expect(bar(page)).toHaveText('+0.3');
  await button(page, 'Keep playing').click();
  await expect(bar(page)).toHaveText('−3.1');
});

test('is there again after a refresh, without asking the engine a second time', async ({ page }) => {
  await openGame(page, 'e4 e5', { scores: { 2: 'cp -310' } });
  await expect.poll(async () => (await storedGame(page)).moves.at(-1)?.evaluation).toEqual({ cp: -310 });
  // Asking would show an error now, and end this test.
  await page.context().unroute('**/engine/*.js');
  await page.route('**/engine/*.js', (route) => route.abort());
  await page.reload();
  await expect(bar(page)).toHaveText('−3.1');
  await expect(yourMove(page)).toBeVisible();
});

test('shows no number instead of a wrong one when the engine cannot start', async ({ page, quiet }) => {
  quiet.allow(/could not (move|be evaluated)/);
  quiet.allow(/Failed to load/);
  await page.route('**/engine/*.js', (route) => route.abort());
  await page.goto('/');
  await startGame(page, { level: 'Easy' });
  await drag(page, 'e2', 'e4');
  await expect(bar(page)).toHaveText('–');
  await expect(bar(page)).toHaveAttribute('aria-valuetext', 'No evaluation');
  await expect(button(page, 'Try again')).toBeVisible();
  await page.unroute('**/engine/*.js');
  await button(page, 'Try again').click();
  await expect(bar(page)).toHaveText(/^[+−]?\d/);
});

test.describe('Stockfish itself', () => {
  test('evaluates the position after every move, and the number is stored with the move', async ({ page }) => {
    await page.goto('/');
    await startGame(page, { level: 'Easy' });
    await drag(page, 'e2', 'e4');
    await expect(yourMove(page)).toBeVisible({ timeout: 8_000 });
    const stored = async () => (await storedGame(page)).moves[1]?.evaluation;
    await expect.poll(stored).toBeDefined();
    const evaluation = await stored();
    if (!evaluation || !('cp' in evaluation)) throw new Error('nobody can force checkmate after one move');
    // The bot may have answered with any move, and none of them loses a piece.
    expect(evaluation.cp).toBeGreaterThan(-100);
    expect(evaluation.cp).toBeLessThan(400);
    await expect(bar(page)).toHaveText(/^([+−]\d\.\d|0\.0)$/);
    expect((await bar(page).textContent())?.replace('−', '-')).toBe(
      `${evaluation.cp >= 5 ? '+' : ''}${(evaluation.cp / 100).toFixed(1)}`.replace('-0.0', '0.0'),
    );
  });

  test('a piece in your hand stays there when a new evaluation comes', async ({ page }) => {
    await page.goto('/');
    await startGame(page, { level: 'Easy' });
    await drag(page, 'a2', 'a3');
    await expect(yourMove(page)).toBeVisible({ timeout: 8_000 });
    await lift(page, 'd2', await centre(page, 'd4'));
    expect((await storedGame(page)).moves[1]?.evaluation, 'the piece was picked up too late').toBeUndefined();
    await expect.poll(async () => (await storedGame(page)).moves[1]?.evaluation).toBeDefined();
    await expect(page.locator('[data-lifted]')).toHaveCount(1);
    await page.mouse.up();
    await expect(page.locator('[data-piece="wP"][data-at="d4"]')).toHaveCount(1);
  });
});

for (const look of ['Light', 'Dark']) {
  test(`the number is easy to read at both ends in the ${look.toLowerCase()} look`, async ({ page }) => {
    await openGame(page, 'e4 e5', { next: 'Nf3', scores: { 2: 'cp 250', 3: 'cp -250' } });
    await page.getByRole('radio', { name: look }).check();
    await expect(bar(page)).toHaveText('+2.5');
    expect((await textContrast(page)).unreadable).toEqual([]);
    await drag(page, 'g1', 'f3');
    await expect(bar(page)).toHaveText('−2.5');
    expect((await textContrast(page)).unreadable).toEqual([]);
  });
}

for (const [name, width, height] of [
  ['full HD screen', 1920, 960],
  ['laptop', 1366, 650],
  ['tablet held sideways', 1024, 768],
  ['tablet held upright', 768, 1024],
] as const) {
  test(`is completely visible on a ${name}, as high as the board, and the widest numbers fit`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await openGame(page, 'e4 e5 Nf3 Nc6', { scores: { 2: 'mate -12', 4: 'cp 10400' } });
    await expect(bar(page)).toBeInViewport({ ratio: 1 });
    const [beside, board] = [
      await bar(page).boundingBox(),
      await page.getByRole('group', { name: 'Chessboard' }).boundingBox(),
    ];
    expect([beside?.y, beside?.height]).toEqual([board?.y, board?.height]);

    /** The space between the text and the edges of the bar, in pixels: left and right. */
    const room = () =>
      bar(page).evaluate((element) => {
        const text = document.createRange();
        text.selectNodeContents(element.querySelector('b') ?? element);
        const [inner, outer] = [text.getBoundingClientRect(), element.getBoundingClientRect()];
        return Math.min(inner.left - outer.left, outer.right - inner.right);
      });
    await expect(bar(page)).toHaveText('+104');
    expect(await room()).toBeGreaterThanOrEqual(1);
    await button(page, 'Undo move').click();
    await expect(bar(page)).toHaveText('−M12');
    expect(await room()).toBeGreaterThanOrEqual(1);
  });
}
