# Personal Chess Academy

A chess app for one person on this PC: play Stockfish at three levels, with an evaluation bar and a game history. `README.md` is the user guide, `docs/features.md` says which files belong to which feature.

## Stack

- Language: TypeScript in strict mode.
- Screens: React 19 with plain CSS, without a router, a state library or a CSS framework.
- Build: Vite, and there is no server code besides the start file.
- Chess rules: chess.js, and only `src/core/chessRules.ts` calls it.
- Engine: Stockfish 19 lite as WASM in the browser, one copy for the bot and one for the evaluation bar.
- Storage: IndexedDB through the library idb.
- Checks: Biome for code style, Vitest for logic, Playwright for the app in real browsers.

## Commands

Put the project's own Node first in the path of every new shell, because the Node installed on this PC is too old and must stay as it is.

- Git Bash: `export PATH="$PWD/.tools/node:$PATH"`
- PowerShell: `$env:PATH = "$PWD\.tools\node;$env:PATH"`

Then:

- `npm run dev` opens the app for development on port 4821, with its own data.
- `npm run check` checks types and code style.
- `npx biome check --write` repairs formatting.
- `npm run build` updates `dist`, the app that the user plays on.

Port 4820 is the user's own running app with their real games: do not stop it, and do not test there.

## Layers

- `src/core` is the game itself and imports nothing from `src/engine`, `src/storage` or `src/ui`.
- `src/engine` and `src/storage` import only from `src/core`, never from each other or from `src/ui`.
- `src/ui` shows the game and gets the session, the evaluation and the stored games as props.
- `src/main.tsx` creates all of these objects and connects them.

## Rules

- The state of a game changes only through the methods of `GameSession` in `src/core/gameSession.ts`.
- The app writes to IndexedDB only through `GameRepository` in `src/storage/gameRepository.ts`.

## How to read the code

1. List the sections of `docs/features.md`: `grep -n "^## " docs/features.md`. The headings also have the Vietnamese names.
2. Read only the section you need. None is longer than 12 lines: `grep -A 11 "^## Replay" docs/features.md`.
3. Open only the files that you have to change. Do not scan the whole project.

## How to test

While you work, run only the test files named in the section, in one browser and with a short report:

- One file with logic: `npx vitest run tests/core/pgn.test.ts --reporter=dot`
- One file in one browser: `npx playwright test tests/browser/replay.spec.ts --project=opera --reporter=dot`
- One test of it: `npx playwright test tests/browser/replay.spec.ts -g "arrow keys" --project=opera --reporter=dot`

The projects in `playwright.config.ts` are `opera` (the user's browser), `chrome` and `edge`. Playwright builds the app by itself. To start a browser test from any position, use `openGame` in `tests/browser/helpers/board.ts`, which also puts a simple engine in place of Stockfish. A second run at the same time needs its own port in the variable `TEST_PORT`, for example 4823.

Run everything once, before you commit:

1. `npm run check`
2. `npx vitest run --reporter=dot`
3. `npx playwright test --reporter=dot` (all three browsers, several minutes, so run it in the background)

## Keep the documents true

When a change touches files, a flow or behaviour, update `docs/features.md` in the same commit. Write no line numbers and copy no code into it, and keep every section within 12 lines.
