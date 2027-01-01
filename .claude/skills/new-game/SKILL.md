---
name: new-game
description: Checklist for adding a new game to Sokeeable or adding a mode to an existing one. Use before calling a game done, so no place it must be registered is missed.
---

# Adding or changing a Sokeeable game

The rules themselves are in the root `CLAUDE.md` (Product decisions, Results and statistics, Accessibility). This is the
list of places to touch, so nothing is forgotten. Copy the newest game as the model: `src/games/listen-and-type`
(PR 161) for a solo game with a server run, `src/games/word-dice` or `src/games/swipe-cards` for one with a board and
duels. Compare the finished game with them: a feature that several games have must work and look the same.

## 1. The game itself

- `src/games/<id>/` with `index.ts`, the page component, `components/`, `hooks/`, `utils/`, `types/`, its own i18n
  files (`types/i18n.ts`, `utils/i18n.ts`, `hooks/useI18n.ts`, copied from a game) and a short `CLAUDE.md` with its decisions.
- Shared pieces only: `Button`/`ButtonLink`, `TextInput`/`Select`, `Chip`, `Alert`, `cardClass`, `Dialog`. Buttons in one
  row have the same `size`, `EndGameButton` and `HomeButton` included.
- Title: the page's `h1` is `<GameTitle>Game name</GameTitle>` (shared): it shows the card's icon and colour, and
  `GameShell` adds the colour's glow behind the whole page and header (a new accent also needs its `--game-accent` rule in `src/index.css`). Pick an `accent` no other game uses (see section 2).
- Start screen: `useGameStart(atStart)` and `<PlayFromAddress onStart={...} />` (`?play=round` starts a round at once).
- During a round: `EndGameButton` + `useEndGame(onEnd)` with the game's own sentence and `onLeave` (back link, menu and
  browser Back then ask the same question). End game shows the game's end screen with what was played so far, marked as
  not counted (`results.ended`), with the replay button and Home; never straight home. A duel turn ends on the duel page,
  which ends with the shared `DuelFooter` (Home for its players, Rematch for its creator once it is over, "Play a
  round" only for visitors); add the duel table to `rematch_duel` and `duel_rematch`. A clock the browser keeps stands still while the question is open.
- End screen: replay button that starts the next round at once, plus `HomeButton` next to it. It starts with the shared `MascotCheer` (Kee happy after a good round, encouraging otherwise; pick the rule with `cheerMood` / `goodShare` from `src/utils/mascot.ts`). `MascotCheer` also shows what the round earned (points, streak, goal, new badges) with no code from the game, as long as its round shows `EndGameButton`. The main score counts up with `useCountUp(score)`. Under the buttons goes the shared `ResultShare` in Vadym's challenge style (2026-12-31): `title` = `share.title` (name and emoji), `result` = `share.result` ("🎲 I scored {count} points in Word Dice!", never an answer) or `null` when the score is 0, `about` = `share.about` (what the game is about, "You make English words from random letters."; `detail` for a line on what the player did), `challenge` = `share.challenge` ("Can you beat my score?"), url `gameShareUrl('/<path>')`; Ukrainian with plural forms and no gendered wording; leave it out after End game and in practice runs.
- After an answer: the shared `NextButton`. Right/wrong shown with a sign too (`AnswerMark` or ✓/✗), news in an `<output>`.
- Level from `usePlayLevel()`, never `settings.level`; Ukrainian next to English words inside `UkrainianHelp` (shown only at pre-intermediate and below; `wantsTranslation(level)` for anything else that picks Ukrainian or English help).
  Signed out must work (and without Supabase at all, from a bundled bank that counts nowhere).
- No repeats: deal unseen items first (`src/utils/recentPicks.ts`, key `<id>:recent`; signed in, the server orders by
  the account's own rows).
- Settings that follow the account: `usePreference('<key>', ...)` with a strict `isValid`; add the key to the list in
  `CLAUDE.md` (App state).
- Fits a phone with no scrolling during a round: check at 390×664 (iPhone Safari) and 320 px wide, dark and light.

## 2. Registering the game (all of these)

- `src/types/game.ts`: the `GameId`, and a new `Accent` if it needs one, with its classes in `src/utils/games.ts`
  and a light value in the `html[data-theme='light']` block of `src/index.css`.
- `src/data/games.ts`: the entry (id, path, load, component, emoji, accent), like the other entries.
- `src/data/gameGroups.ts`: the id on exactly one shelf (Words, Grammar, Typing and listening, For kids); a test fails
  if a game is on none or on two.
- Texts: `game.<id>.title` and `game.<id>.description` in `src/locales/{en,uk}/home.ts` (the description is one short
  line for the compact card, about 30 characters, not a paragraph); the game's texts in
  `src/locales/{en,uk}/<id>.ts`; the catalog in `test/locales/locales.test.ts`; a `noHardcodedText` test like the other games.
- Search: `seo.<id>.description` in `src/locales/{en,uk}/seo.ts` (one or two sentences, at most about 160 characters,
  for Google and link previews) and the id in `INDEXED_GAMES` (`src/utils/seo.ts`), so the build writes `<id>.html` and
  lists it in `sitemap.xml`; a test fails if it is missing. Leave a game out only if visitors can't play it (My Mistakes).
- `src/utils/totals.ts` `GAME_IDS` (profile's games played per game).
- Badges: `src/data/achievements.ts`, `src/types/achievements.ts`, `FIELDS` in `src/utils/achievements.ts`, the group in
  `src/components/profile/AchievementsSection.tsx`, texts in `src/locales/{en,uk}/achievements.ts`.
- Data download: `exportData` in `src/lib/accountData.ts` (+ `src/types/accountData.ts`), the PDF report
  (`src/utils/dataReport.ts`, `src/lib/reportPdf.ts`), and `/privacy` texts (`src/locales/{en,uk}/privacy.ts`).
- `scripts/a11y.mjs` `GAMES` (axe checks its page, its round and its End game question).
- `scripts/check-rls.mjs`: a bank table with no policy goes in `SERVICE_ONLY_TABLES`; run functions that signed-out
  visitors call go in `ANON_FUNCTIONS`.
- Tests that count the games: `test/App.test.tsx`, `test/data/games.test.ts`, `test/AppAchievements.test.tsx`.
- A board (only if Vadym wants one): the game in the `leaderboard` SQL and in `BOARD_GAMES` (`src/utils/leaderboard.ts`), its `stats.board.*` and `stats.score.*` texts and `GAMES` in `StatsPage`. A game that scores out of ten gets a points board (its league points added up in `board_scores`, the game in `POINTS_BOARDS` and a `stats.hint.*` text).
- Duels (only if Vadym wants them): shared `DuelShare`, `DeleteDuelButton`; the duel table in `my_duels`,
  `delete_duel`, `delete_waiting_duels`, and `src/utils/duelRecord.ts` (`duelRecordPath`, `DUEL_GAMES`, `DUEL_GAME_EMOJI`, so "Start a new duel" offers it); `<PlayFromAddress play="duel" onStart={challenge} />` on the start screen for `?play=duel`; the push trigger
  `push_duel_joined('<id>')` and `push_duel_rematch('<id>')` on the duel table, and the game's name in `src/locales/*/push.ts` (`push.game.<id>`).
  Both players see the result on the duel page the moment their turn ends, however it ends (the clock, End game, the
  last card): the server marks the side done at once, as `finish_dice_run` / `finish_swipe_run` do. Check each case
  against Word Builder, with the other player done before and after.
  The students' daily duel limit: the trigger `count_duel_entry('<id>')` on the duel table, the same check in its
  `join_*` function (returns the view with `daily_limit`), `createDuelWith` + `useDuelCreation` for "Challenge a
  friend", `dailyLimitOf` in its duel parser and `DuelLimitNotice` on its duel page.
  Live updates: the trigger `live_duel` on the duel table (`private.live_duel_changed('<id>', '{<columns that change
  during a turn>}')`, so a score the other side can't see yet sends nothing), the game in `DUEL_GAMES`
  (`src/utils/live.ts`), and `useDuelLoad` in its duel hook (it reads the duel, listens with `useDuelPing`, and handles failed reads). A game that gets class games writes
  its scores to `class_players`, which already signals.
  Leaving the game during a duel or class turn: the game in the `turn_away` check and in `private.turn_away_role` and
  `duel_away` (its duel table and when a turn has started), `useTurnAway` in its duel hook (`useClassTurn` already has it
  for class games) with `AwayCheck` next to the board, `AwayRule` beside its duel rules, and `useDuelAway` +
  `AwayNote` next to each side's result.

## 3. The database (a new migration, see the database-migration skill)

- Server-checked runs: a `<id>_runs` table (RLS, read own rows, column grants), `start_/answer_/end_` functions, a pace
  check, the bank in its own table.
- `create or replace` each shared function with the new game added: `played_results`, `refresh_platform_stats`,
  `league_points`, `my_achievements`, `delete_my_results` (`my_totals` and `my_activity` read `played_results`, so
  they follow). Copy the latest version of each from the newest migration that defines it, never an older one.
  `played_results` stays `language plpgsql` with `set plan_cache_mode = force_custom_plan`, or it reads every player's rows.
- A round goes into `played_results` (and the game's round badges) only when it was played to the end, not left with
  End game, and had at least one answer; an answer that was wrong still counts (Vadym, 2026-12-30).
- SQL tests in `supabase/tests/<id>.sql`, including what a player must not be able to do.
- A game with questions that are right or wrong may feed My Mistakes: a trigger calling `note_mistake`, its game in the
  `mistakes.game` check, and its bank in `mistake_live`, `mistake_item` and `answer_mistake` (only if Vadym wants it).

## 4. Before saying it is done

- Every check in `.github/workflows/ci.yml` (lint, typecheck, knip, deps, test:coverage, test:sql, check:rls,
  migrations:check, build, a11y) passes.
- Screenshots: desktop dark and phone light, one in each language, in project files under `<id>/`.
- The PR lists which migrations Vadym must run, in order. Update `CLAUDE.md` (the game's line under Results and
  statistics, the locale file list) when the game adds a platform-wide rule.
