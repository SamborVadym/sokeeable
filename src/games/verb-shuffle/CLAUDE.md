# Verb Shuffle module

One verb, three sentences in different tenses, and the verb's forms: the player puts each form into the sentence where it
fits, by tapping a form and then a gap (or a gap and then a form), checks, and sees for each sentence the clue that gives
the tense away and why. Five puzzles a round. A module of Sokeeable (`src/games/verb-shuffle`, route `/verb-shuffle`).
The repo-wide conventions are in the root `CLAUDE.md`.

## Product decisions

- Vadym's idea (2026-12-31): three sentences in random different tenses with one verb in different forms; put the right
  form into the right sentence, and something for a Hard level. Hard (Vadym: "3 sentences, but with tenses picked so
  it's harder to tell which to insert"): tenses that are easy to mix up (Present Perfect / Present Perfect Continuous /
  Past Perfect...), subtler clues, plus one extra form that fits none of the sentences (the coordinator's suggestion,
  Vadym: "go on, add this game too"). Easy: clear time words, three forms. The name "Verb Shuffle" was the
  coordinator's pick, not confirmed by Vadym: it lives in `GameTitle`, `home.ts`, `seo.ts` and the share texts.
- The level follows the profile until the player picks on the start screen: Hard from Upper-intermediate
  (`modeForLevel`); the pick is the `verbShuffle` preference (`verb-shuffle:settings` signed out).
- Every sentence has exactly one right form among those offered, and its clue is words of the sentence itself (the build
  script checks it is there). Sentences and forms are always English (`lang="en"`); the tense's name stays English and
  why follows the interface language at every level; the verb's Ukrainian translation sits in `UkrainianHelp`.
- No dragging: tapping works with a mouse, a finger and the keyboard (gaps and forms are buttons with `aria-pressed`;
  a gap's `aria-label` says its number and what it holds). Tapping a filled gap gives its form back; a form put into a
  filled gap sends the old one back. A sentence's mark is ✓/✗ with text, the right form under a wrong one.
- The bank (`scripts/verb-shuffle/uses.txt` for the reasons, `puzzles.txt` for the puzzles, all our own sentences):
  `npm run build:verb-puzzles -- <migration name>` checks it, writes `data/puzzles.json` and a migration loading
  `verb_uses` and `verb_puzzles`; a test keeps them equal. Add puzzles at the end; a change needs a new migration.
- A round is a server run (`verb_runs`): `start_verb_run(mode, recent)` deals five puzzles of the mode (unseen first,
  the tab's recent ones last, `verb-shuffle:recent`) one at a time with the forms shuffled and no answer;
  `answer_verb(run, forms)` checks the three and gives the next. A puzzle checked within 3 s marks the run not paced.
  One league point per sentence right in a counted run (points board, at most 15 a round); End game asks first, closes
  the run (`end_verb_run`) and shows the answers so far, not counted. Without a server the browser plays from the
  bundled bank, which counts nowhere.
- Wrong sentences go to My Mistakes (item `<puzzle id>:<n>`, a choice between the puzzle's forms).
- Sharing uses Vadym's challenge style (2026-12-31), like every game: the score, what the game is about, then "Can you
  beat my score? Play free on Sokeeable:" (root `CLAUDE.md`, Sharing a result).
- A round must fit a 390 × 664 phone with Check visible: on a phone the sentences are 15 px with tighter lines and the
  forms smaller (Hard's four forms in two rows).
