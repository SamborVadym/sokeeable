# Word Groups module

Sort the words on the board into hidden groups (four fruits, four parts of a car, four words that mean "very big"…),
picking a group at a time and checking it. Two sizes: Easy, 3 groups of 3 words, and Hard, 4
groups of 4. A module of Sokeeable (`src/games/word-groups`, route `/word-groups`). The repo-wide conventions are in the
root `CLAUDE.md`.

## Product decisions

- Vadym asked for a game like a well-known daily word-grouping puzzle (2026-12-25) and picked the name "Word Groups".
  Everything is our own: name, look, colours and puzzles. Never copy that game's name, puzzles, texts, colours or design.
  Solo, with no duels. Its board adds up points over the period (Vadym, 2026-12-26), the same as the league.
- His asks: a choice of size (Easy 3×3, Hard 4×4; `preferences.wordGroups`, Hard by default), themes simpler for Easy,
  and only everyday words. Groups are built on meaning only (Vadym, 2026-12-26, after "bee" fitted Insects as well as
  "Sound like letters"): things of one kind, parts of one thing, words that mean the same (the silent-letter groups
  stay); never words that only go with another word, sound like something, hide something or have a second meaning,
  and no word may fit another group of its puzzle, even loosely (the build script refuses `+` marks and a word that
  the bank puts under the title of another group of its puzzle). 4 mistakes in both sizes; a right guess costs nothing and you can lose ("Out of
  mistakes", the groups not found are shown in grey with ✗). A guess one word away from a group says so ("So close");
  the same wrong guess twice costs nothing.
- Animation (his ask; 2026-12-26 he asked for the cards to move and gather into the bar): the tiles of a found group
  hop one after another (`group-hop`, `--hop` = its place in the pick), then slide into the top row in the order picked,
  turning green (`gather`: the reducer moves them to the front and `useTileFlip` slides every tile from its old place to
  the new one, FLIP with the Web Animations API), close up while their words fade (`group-merge`) and the group's bar
  takes their place: the bar shows at once in the tiles' colours and only its words fade in (`group-in`), so the tiles
  seem to become it (2026-12-26, Vadym: smoother; every step eases in and out and starts as the last one ends); the other tiles slide up too, and a shuffle slides as well. A
  wrong guess shakes (`group-shake`). The steps wait `HOP_MS`, `GATHER_MS` and `MERGE_MS` only when motion is allowed
  (`motionAllowed`); with reduced motion nothing moves and nothing waits. Found groups are green with ✓ (the game's
  accent), never a state shown by colour alone.
- The bank (`scripts/word-groups/puzzles.txt`, written for Sokeeable) has three tiers: 1 beginner and elementary, 2
  pre-intermediate and intermediate, 3 the levels above (signed-out visitors play tier 3). Each puzzle is four groups
  of four, easiest first; the Easy puzzle is the first three groups with their first three words, so one bank serves
  both sizes and the first three words of each group must make the theme clear. `npm run build:word-groups -- <migration
  name>` checks every puzzle (the rules above), then writes the bundled copy (`data/puzzles.json`) and a migration
  that upserts every puzzle into `group_puzzles`; a test keeps the bundle equal to the newest such migration. Add
  puzzles at the end (ids follow the order); a change needs a new migration (`..._word_groups_puzzles_NN`).
- A round is a server run (`group_runs`): `start_group_run(size, level, recent)` deals a puzzle the account hasn't had
  (else the one had longest ago; the tab's recent ones last, `word-groups:recent`) with its words mixed and no groups;
  `guess_group` checks each guess, and the groups reach the browser only when found or when the round is over. A guess
  within 1.5 s of the last one marks the run not paced. End game asks first, closes the run (`end_group_run`) and shows
  what was found; that round doesn't count. Without a server (or when it gives no round) the browser plays from the
  bundled bank, which counts nowhere.
- Counting: an account's round played to the end at a person's pace gives 2 league points per group found in Easy and 3
  in Hard (`group_points`) and counts for badges (`groupsRounds` solved, `groupsPerfect` solved with no mistake,
  `groupsFound` from `group_progress`); finished with a group found or a mistake made (a lost puzzle too) it is a played result (`played_results`; Vadym,
  2026-12-30).
- Strings: `src/locales/en/word-groups.ts` is the reference, `src/locales/uk/word-groups.ts` has the same keys. Themes
  and words are always English (`lang="en"`); a theme's Ukrainian goes inside `UkrainianHelp`. A test fails on
  hard-coded visible text in `components/`.
