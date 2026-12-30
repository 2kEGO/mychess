# Features and their files

One section for each feature, and three flows at the end. Find your section by its heading and read only that one. "By hand" means in the app that `npm run dev` opens. These files serve many features: `src/core/types.ts` (all data types), `src/ui/shared/words.ts` (texts used more than once), `src/ui/shared/Icon.tsx` (icons), `src/ui/styles/tokens.css` (all colours), `src/ui/styles/base.css` (buttons and paper), `src/core/listeners.ts` (how the screens hear about changes). Tools for tests: `tests/core/testBot.ts` (a bot that answers when the test says so), `tests/core/records.ts` (finished games), `tests/browser/helpers/board.ts` (open a written game in the browser).

## New game (ván mới, chọn màu, chọn mức) P01

- **Does:** The form beside the board where you choose a colour and a level. It is the first screen when no game is stored, and the board already turns to the chosen side.
- **Main files:** `src/ui/new-game/NewGame.tsx`, `src/ui/play/PlayScreen.tsx` (what is chosen, which panel is open), `src/core/gameSession.ts` (`start`)
- **CSS:** `src/ui/styles/new-game.css`, and `.controls` in `src/ui/styles/play.css`
- **Tests:** `tests/browser/new-game.spec.ts`, `tests/core/gameSession.test.ts`
- **By hand:** Start as Black: the board turns and the bot moves first. After a move of yours, press New game: a warning appears, and Keep playing brings the game back.
- **Easy to break:** The running game goes on behind the form until Start game is pressed. The form has to fit on a laptop (1366 × 650) together with the warning.

## Chess rules and endings (luật cờ, chiếu hết, hoà) P03

- **Does:** Says which moves are legal, plays them, and recognises checkmate and the four kinds of draw.
- **Main files:** `src/core/chessRules.ts`, `src/core/types.ts`
- **CSS:** none
- **Tests:** `tests/core/chessRules.test.ts`, with the written games in `tests/core/games.ts`
- **By hand:** Castle, get into check and see that only moves that answer it are marked, then play until checkmate.
- **Easy to break:** Repetition and the 50-move rule need all moves, so never set up a running game from its FEN alone. Checkmate is asked before the draws. The rules do not know resignation: `GameSession` adds it.

## Board and moving pieces (bàn cờ, kéo quân, bấm, bàn phím) P03

- **Does:** Draws the board. You move by dragging, by clicking or tapping, or with the arrow keys and Enter.
- **Main files:** `src/ui/game/Board.tsx`, `src/ui/game/useDragging.ts`, `src/ui/game/boardGeometry.ts`, `src/core/pieces.ts` (where each piece stands), `src/ui/game/BoardSide.tsx` (frame), `src/ui/shared/PieceImage.tsx`
- **CSS:** `src/ui/styles/play.css` (`--square`, `.slab`, `.sq`, `.pc`)
- **Tests:** `tests/browser/board.spec.ts`, `tests/core/pieces.test.ts`
- **By hand:** Flick a piece quickly, drop one beside the board, press Escape while dragging, and make a move with the keyboard alone.
- **Easy to break:** A dragged piece is moved directly on the page, not through React. The target square comes from the release itself, not from the last movement. Pieces are named after their first square and keep their order, otherwise they stop gliding. The replay uses the same board.

## Promotion (phong cấp) P03

- **Does:** When a pawn reaches the last row, a list opens on that square to choose a queen, rook, bishop or knight.
- **Main files:** `src/ui/game/PromotionPicker.tsx`, `src/ui/game/Board.tsx` (`tryMove`, `closePicker`)
- **CSS:** `src/ui/styles/play.css` (`.picker`)
- **Tests:** `tests/browser/board.spec.ts` (group "promotion"), `tests/core/chessRules.test.ts`
- **By hand:** The app cannot set up a position, so bring a pawn through against the Easy bot. Try a knight, the X, Escape and a click beside the list.
- **Easy to break:** The board recognises a promotion by finding more than one legal move between the same two squares. On a touch screen, the tap that opens the list must not choose a piece.

## Stockfish connection (engine, Stockfish) P02 P08

- **Does:** Starts Stockfish in the background of the browser, asks it one question at a time and reads its answers.
- **Main files:** `src/engine/stockfishClient.ts`, `src/engine/browserEngine.ts`, `src/engine/uciMoves.ts`, `public/engine/stockfish-19-lite-single.js`, `public/engine/stockfish-19-lite-single.wasm`
- **CSS:** none
- **Tests:** `tests/engine/stockfishClient.test.ts`, `tests/engine/engineFiles.test.ts`, `tests/browser/bot.spec.ts`
- **By hand:** Block `/engine/` in the browser's developer tools and start a game as Black: the paper says that the bot can't move. Unblock it and press Try again.
- **Easy to break:** The files in `public/engine` must stay exactly as published. The bot and the evaluation bar each need their own copy. Scores are seen from the side to move. Pass the abort signal on, or late answers reach the wrong position.

## Bot levels (bot, độ khó, mức) P02

- **Does:** Easy, Medium and Hard: Stockfish scores the moves, then the bot picks one the way a player of that level might.
- **Main files:** `src/engine/opponent/profiles.ts` (the numbers), `src/engine/opponent/stockfishOpponent.ts`, `src/engine/opponent/movePicker.ts`, `src/core/evaluation.ts` (`winChance`), `src/core/material.ts`
- **CSS:** none
- **Tests:** `tests/engine/movePicker.test.ts`, `tests/engine/stockfishOpponent.test.ts`, `tests/core/material.test.ts`, `tests/browser/bot.spec.ts`
- **By hand:** Measure with `node tests/bot-matches/play.ts 30 person:easy person:medium person:hard`, then play a game at the changed level.
- **Easy to break:** Any new number changes the strength, so measure again. Every game keeps its own copy of the numbers. `winChance` also draws the evaluation bar. The levels are described in `src/ui/new-game/NewGame.tsx` and `README.md` too.

## Openings (khai cuộc) P02

- **Does:** Medium and Hard play known openings at the start of a game. Easy does not.
- **Main files:** `src/engine/opponent/openings.ts` (the lines and `openingMove`), `src/engine/opponent/profiles.ts` (`openings`), `src/core/chessRules.ts` (`readMove`)
- **CSS:** none
- **Tests:** `tests/engine/openings.test.ts`
- **By hand:** Start a few Medium games as White with e4 or d4: the bot answers with different known defences.
- **Easy to break:** An opening is recognised by its moves in their order, not by the position. Moves must be written exactly as the app writes them, also with the + for check. A line that appears twice or favours one side clearly fails the tests.

## Evaluation bar (thanh đánh giá) P08

- **Does:** Shows beside the board who is better, and after the game the result. The final number is stored with the move.
- **Main files:** `src/engine/evaluation/evaluationService.ts`, `src/ui/play/EvaluationBar.tsx`, `src/ui/play/barReading.ts`, `src/core/evaluation.ts`, `src/core/gameSession.ts` (`keepEvaluation`)
- **CSS:** `src/ui/styles/play.css` (`.bar`, `.slab`)
- **Tests:** `tests/engine/evaluationService.test.ts`, `tests/core/evaluations.test.ts`, `tests/ui/barReading.test.ts`, `tests/browser/evaluation-bar.spec.ts`
- **By hand:** Play as White and as Black: your side is at the bottom, and plus always means White is better. Undo and refresh: the number is there at once.
- **Easy to break:** Stored evaluations are always seen from White. The search on the bot's turn must end before the bot answers (`replyAfter` in `src/engine/opponent/profiles.ts`). Keeping an evaluation counts as a change of the game: it saves and draws again.

## Undo (đi lại, lùi nước) P04

- **Does:** Takes back your last move and everything after it, also after checkmate or a draw. The moves are kept in `takenBack` for the later Review Mode.
- **Main files:** `src/core/gameSession.ts` (`undo`), `src/core/undoPolicy.ts` (when, and how often at each level), `src/ui/play/GameControls.tsx`, `src/ui/play/PlayScreen.tsx`
- **CSS:** `.controls` in `src/ui/styles/play.css`, `.btn` in `src/ui/styles/base.css`
- **Tests:** `tests/core/gameControls.test.ts`, `tests/core/undoPolicy.test.ts`, `tests/browser/controls.spec.ts`
- **By hand:** Undo while the bot is thinking and after your move was answered. As Black, the first move of the bot cannot be taken back.
- **Easy to break:** The bot's question has to be aborted first. The rules are set up again from the moves that are left, so repetitions count correctly. After a resignation there is no undo. The history keeps the old result until the game ends again.

## Resign and restart (xin thua, chơi lại) P04

- **Does:** Resign ends the game as a loss, Restart begins again with the same colour and level. Both ask first when there is something to lose.
- **Main files:** `src/ui/play/EndGameQuestion.tsx`, `src/ui/play/GameControls.tsx`, `src/ui/play/PlayScreen.tsx`, `src/core/gameSession.ts` (`resign`, `restart`)
- **CSS:** `.controls` in `src/ui/styles/play.css`, `.btn` in `src/ui/styles/base.css`
- **Tests:** `tests/browser/controls.spec.ts`, `tests/core/gameControls.test.ts`
- **By hand:** Double-click Resign: the question stays open. Press Escape, resign, and see the game in the history. A restarted game is not there.
- **Easy to break:** The question takes the place of the buttons, so the focus has to be moved by `PlayScreen`. Who wins after a resignation is also worked out in `src/storage/backup.ts`.

## Saving and resuming (lưu ván, chơi tiếp) P04

- **Does:** Saves the game after every change and goes on with it when the app opens again.
- **Main files:** `src/storage/autosave.ts`, `src/storage/gameRepository.ts`, `src/storage/storedGame.ts` (format and old versions), `src/main.tsx`, `src/core/gameSession.ts` (`resume`, `recordOf`)
- **CSS:** `.notice` in `src/ui/styles/play.css`, for the message that a game cannot be saved
- **Tests:** `tests/storage/autosave.test.ts`, `tests/storage/storedGame.test.ts`, `tests/browser/resume.spec.ts`, `tests/browser/history.spec.ts` (data of the old version)
- **By hand:** Refresh during a game, also while the bot is thinking. Close the tab and open the app again.
- **Easy to break:** A game is set up again from its moves. Only what `recordOf` lists is stored. Never change the numbers of version 1 in `src/storage/storedGame.ts`. The app must still work when the browser stores nothing or the stored game is damaged.

## Only one tab (hai tab, mở nhiều tab) P04

- **Does:** The tab that you opened last has the game. The others show a button that brings it back.
- **Main files:** `src/storage/onlyTab.ts`, `src/main.tsx`, `src/ui/OtherTab.tsx`
- **CSS:** `.notice` and `.elsewhere` in `src/ui/styles/play.css`
- **Tests:** `tests/browser/resume.spec.ts` (group "when the app is open in two tabs")
- **By hand:** Open the app in a second tab, then press Play here in the first one.
- **Easy to break:** A visible tab takes the lock away from any other, a hidden one gets it only when it is free. Do not let tabs wait in line for it: Opera GX opens old tabs again. Whatever runs in the background has to be stopped in `src/main.tsx` when the tab loses the game.

## Move list and player lines (danh sách nước đi, lượt đi) P05

- **Does:** The scoresheet beside the board, and a line for each player that says whose turn it is and when you are in check.
- **Main files:** `src/ui/game/MoveList.tsx`, `src/ui/game/PlayerStrip.tsx`, `src/ui/game/BoardSide.tsx`, `src/ui/play/GamePanel.tsx`, `src/ui/play/PlayScreen.tsx` (the texts about the turn)
- **CSS:** `src/ui/styles/play.css` (`.strip`, `.state`, `.cols`, `.moves`, `.mv`)
- **Tests:** `tests/browser/move-list.spec.ts`, `tests/browser/bot.spec.ts`
- **By hand:** Play until the list is full: the newest move stays in view, and no row is cut in half.
- **Easy to break:** The replay uses the same list, there with moves that can be clicked. When a message or the result appears above the list, the board must stay where it is, also on tablets.

## Result (kết quả ván) P06

- **Does:** Shows at the end of a game how and why it ended, with four facts. The king of the loser lies down.
- **Main files:** `src/ui/game/GameResult.tsx`, `src/ui/shared/words.ts` (`endingText`, `resultScore`), `src/ui/play/GamePanel.tsx`, `src/ui/game/Board.tsx` (fallen king)
- **CSS:** `src/ui/styles/play.css` (`.result`, `.point`, `data-fallen`)
- **Tests:** `tests/browser/result.spec.ts`, `tests/ui/words.test.ts`
- **By hand:** Resign a game, then undo the end of a game that was checkmate: the result goes away and the king stands again.
- **Easy to break:** The replay shows the same result. The history has shorter words for the same endings (`outcomeText`). The date is the day on which the game began.

## History list (lịch sử ván) P07

- **Does:** A table of all games that have ended, the newest first, each with its final position.
- **Main files:** `src/ui/history/HistoryScreen.tsx`, `src/ui/history/useHistory.ts`, `src/ui/history/MiniBoard.tsx`, `src/storage/gameRepository.ts` (`newest`)
- **CSS:** `src/ui/styles/history.css`
- **Tests:** `tests/browser/history.spec.ts`
- **By hand:** Resign a game and open the history: it is at the top. Open a replay and go back: the list is where you left it.
- **Easy to break:** Games are read 50 at a time while you scroll. The screen is only hidden when you leave it, and its effects run again every time it opens. The table must fit on a tablet held sideways (1024 × 768) and upright.

## Replay (xem lại ván) P07

- **Does:** Goes through a finished game with buttons, the arrow keys, Home and End, or a click on a move.
- **Main files:** `src/ui/history/ReplayScreen.tsx`, `src/core/replay.ts`, `src/ui/game/Board.tsx`, `src/ui/game/MoveList.tsx`, `src/ui/address.ts`
- **CSS:** `src/ui/styles/play.css` (`.replay`, `.steps`)
- **Tests:** `tests/browser/replay.spec.ts`, `tests/core/replay.test.ts`
- **By hand:** Open a game from the history, use every key, refresh the page, then press Back in the browser.
- **Easy to break:** The keys are heard in the whole window, but must leave the look option and Alt with the left arrow alone. The points and the fallen king belong to the last position only. The address of an unknown game leads to the history.

## PGN export (xuất PGN) P07

- **Does:** Saves one game as a text file that other chess programs can read.
- **Main files:** `src/core/pgn.ts`, `src/ui/history/files.ts` (`exportPgn`), `src/core/dates.ts`
- **CSS:** none of its own
- **Tests:** `tests/core/pgn.test.ts`, `tests/browser/files.spec.ts`
- **By hand:** Export a game from the list and from a replay, and open the file in another chess program.
- **Easy to break:** The format is a standard: lines under 80 characters and scores with a plain hyphen, unlike the score on the screen. A resignation is only in the comment and the result.

## Backup and restore (sao lưu, khôi phục) P07

- **Does:** Saves the whole history in one file, and adds the games of such a file that are missing here.
- **Main files:** `src/storage/backup.ts`, `src/ui/history/files.ts` (`backUp`, `restoreFrom`), `src/ui/history/HistoryScreen.tsx`, `src/storage/gameRepository.ts` (`all`, `add`), `src/ui/shared/words.ts` (`restoredText`)
- **CSS:** `src/ui/styles/history.css`, and `.message` in `src/ui/styles/shell.css`
- **Tests:** `tests/storage/backup.test.ts`, `tests/browser/files.spec.ts`, `tests/ui/words.test.ts`
- **By hand:** Back up, then restore the same file: every game is already here. Restore it in a private window: all games are back.
- **Easy to break:** Restoring writes every game again field by field, so a new field is lost until it is added there. Nothing is ever deleted, the copy that ended later stays, and the running game is not touched.

## Frame, menu and messages (khung app, menu, thông báo)

- **Does:** The side column with the menu, the address of every screen, and the messages that go away after some seconds.
- **Main files:** `src/ui/App.tsx`, `src/ui/Screens.tsx`, `src/ui/address.ts`
- **CSS:** `src/ui/styles/shell.css`
- **Tests:** `tests/browser/foundation.spec.ts`, `tests/ui/address.test.ts`, `tests/browser/history.spec.ts` (group "going back and forth"), `tests/browser/files.spec.ts` (messages)
- **By hand:** Go between Play and History with the menu and with the Back button. The game goes on while you are away.
- **Easy to break:** No element may have the id `play` or `history`, or the browser scrolls to it. A hidden screen stays on the page, so tests have to look for visible elements. The element for messages is always there, for screen readers.

## Light and dark look (giao diện sáng, tối)

- **Does:** The option in the side column. The choice is remembered in this browser.
- **Main files:** `src/ui/shared/look.ts`, `src/ui/shared/LookOption.tsx`, `index.html` (applies the look before anything is drawn)
- **CSS:** `src/ui/styles/tokens.css`, and `.look` in `src/ui/styles/shell.css`
- **Tests:** `tests/browser/foundation.spec.ts`, and the tests named "easy to read" in the other files of `tests/browser`
- **By hand:** Choose Dark and refresh: the page is never white for a moment.
- **Easy to break:** `index.html` and `src/ui/shared/look.ts` use the same name in `localStorage`. Colours stand only in `src/ui/styles/tokens.css`, and a new one needs a value that can be read in both looks.

## Start file (mở app, file khởi động)

- **Does:** A double click serves the finished app on port 4820, to this PC only, and opens the browser.
- **Main files:** `Start Chess Academy.cmd`, `scripts/start.ts`, `vite.config.ts` (the ports)
- **CSS:** none
- **Tests:** `tests/start/start.test.ts`
- **By hand:** Double-click the start file twice: the second time it only opens the browser.
- **Easy to break:** It serves `dist`, so a change is only there after `npm run build`. It recognises the running app by the title in `index.html`. Another port is another address to the browser, and the saved games would seem to be gone.

## Flow: one move (luồng một nước đi)

1. `src/ui/game/useDragging.ts` follows the hand: `press`, `follow`, `release`. Clicks and keys go straight to `src/ui/game/Board.tsx`.
2. `tryMove` in `src/ui/game/Board.tsx` looks the move up in `legalMoves`, asks for a piece at a promotion, and calls `onMove`.
3. `move` in `src/ui/play/PlayScreen.tsx` calls `play` of `GameSession` in `src/core/gameSession.ts`.
4. `ChessRules` in `src/core/chessRules.ts` checks and plays the move. `GameSession` adds the time, works out ending and turn, and tells its listeners.
5. The screen draws again: `PlayScreen` reads the new state, and `piecesAfter` in `src/core/pieces.ts` says where the pieces stand.
6. `src/storage/autosave.ts` saves through `src/storage/gameRepository.ts`, and a game that has ended also goes into the history.
7. `src/engine/evaluation/evaluationService.ts` searches the new position and gives the result to `keepEvaluation` of `GameSession`.
8. On the bot's turn, `GameSession` asks `chooseMove` in `src/engine/opponent/stockfishOpponent.ts`, and the answer goes on from step 4.

## Flow: add a field to a game (thêm một trường vào ván cờ)

1. **A field of a move** goes into `TimedMove` in `src/core/types.ts`. Make it optional, like `evaluation`, because old moves do not have it. Set it in `src/core/gameSession.ts`, and check it in `extras` in `src/storage/backup.ts`. This needs no new version.
2. **A field of the game** goes into `GameRecord` in `src/core/types.ts`. It is never optional: a missing value is null. In `src/core/gameSession.ts`, `start` gives it its first value and `recordOf` passes it on.
3. **Version 3 of the stored format is needed** for every new field of `GameRecord`, for a field of a move that is not optional, and when a stored field changes its form or meaning. Go on with steps 4 to 6 then.
4. `src/storage/storedGame.ts`: a new list of fields, `Stored` with version 3, a type for version 2, and a function that converts version 2. Never add a field to the list of version 2.
5. `src/storage/gameRepository.ts`: `loadCurrent`, `save`, a higher number for the database, and an upgrade that converts the current game and the whole history. That upgrade now creates the history and converts from version 1 every time it runs, so first limit both to databases from before version 2.
6. `src/storage/backup.ts`: `rewritten` checks the new field. It must go on reading files with version 2: convert these first, do not just replace the number.
7. Test data: `tests/core/records.ts`, `tests/browser/helpers/stored.ts`, `tests/browser/files.spec.ts`, `tests/engine/stockfishOpponent.test.ts`, and the lists of fields in `tests/storage/autosave.test.ts` and `tests/core/gameControls.test.ts`.
8. Tests to extend: `tests/storage/storedGame.test.ts`, `tests/storage/backup.test.ts`, `tests/browser/history.spec.ts` (group "games from before there was a history").
9. `npm run check` reports every place of steps 1, 2, 4 and 6 that is forgotten, and `loadCurrent` and `save`. **It does not report** the number and the upgrade of the database, stored moves that lack a required field, old backup files that are refused, and optional fields of `TakenBack` and `BotProfile`: make those required.

## Flow: add a screen (thêm một màn hình mới)

1. `src/ui/address.ts`: a name in `Page`, a constant for the address, and `pageAt`.
2. A new folder in `src/ui` for the component, and a CSS file in `src/ui/styles` that is imported in `src/ui/styles/index.css`.
3. `src/ui/Screens.tsx`: show it. Inside `Activity` it stays as you left it, like the history. Without, it starts anew each time, like the replay.
4. `src/ui/App.tsx`: the link in the menu. The menu knows only two pages now: everything that is not Play marks History.
5. `src/ui/shared/Icon.tsx`: the icon of the link.
6. `src/main.tsx`, only when the screen needs a new service: create it there, pass it on through `Screens`, and stop it when the tab loses the game.
7. Focus: `src/ui/App.tsx` moves it to the new screen, unless the screen chooses a place by itself, like `src/ui/history/HistoryScreen.tsx`.
8. Tests: `tests/ui/address.test.ts` and a new file in `tests/browser` that also checks window sizes and contrast, with `tests/browser/helpers/app.ts` and `tests/browser/helpers/contrast.ts`.
9. This file: a new section.
