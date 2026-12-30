# Phrasal Verbs module

Fill the gap in an English sentence with the right word of a phrasal verb ("I'm trying to give ___ smoking": up, in,
off or out), then see the whole verb with its meaning. Ten sentences a round, at the player's level. A module of
Sokeeable (`src/games/phrasal-verbs`, route `/phrasal-verbs`). The repo-wide conventions are in the root `CLAUDE.md`.

## Product decisions

- Vadym picked it from the coordinator's list (2026-12-25, "Phrasal Verbs game": hard for Ukrainians because they can't
  be translated word for word). Solo, with no duels; ten of ten is a common score, so its board adds up points over the period instead of the best round (Vadym, 2026-12-26); a wrong pick goes to My
  Mistakes (`phrasal_runs_mistakes` trigger, 2026-12-25).
- One pick per sentence from four options; the answer can't be changed. After it: ✓/✗ on the options, the sentence with
  the right word filled in, the phrasal verb with its English meaning, and the Ukrainian translation inside `UkrainianHelp`
  (left out for signed-out visitors). Sentences and options are always English (`lang="en"`).
- The bank (`scripts/phrasal-verbs/items.txt`, written for Sokeeable) has three tiers like Listen & Type: 1 beginner and
  elementary, 2 pre-intermediate and intermediate, 3 upper-intermediate and advanced (signed-out visitors play tier 3).
  Every sentence must leave only one option that fits: the wrong options are picked by hand so that pairs that both work
  (turn on/off the light, throw away/out, fill in/out, run into/across) are never offered together. Two-word answers
  (look forward to, run out of) get two-word wrong options. `npm run build:phrasal-items -- <migration name>` checks the
  form, writes the bundled copy (`data/items.json`) and a migration loading `phrasal_items`; a test keeps them equal.
  Add lines at the end of a tier; a change needs a new migration.
- A round is a server run (`phrasal_runs`): `start_phrasal_run(level, recent)` deals ten sentences (the ones the account
  hasn't had first, then the tab's recent ones last, `phrasal-verbs:recent`) and hands them out one at a time with the
  options in a mixed order and no answer; `answer_phrasal` checks each pick and gives the next sentence. An answer within
  1.5 s of its sentence (faster than a person can read it) marks the run not paced. End game asks first, closes the run
  (`end_phrasal_run`) and shows the answers so far; that round doesn't count. Without a server (or when it gives no round)
  the browser plays from the bundled bank, which counts nowhere.
- Counting: an account's round played to the end at a person's pace gives a league point for each right answer
  (`phrasal_points`) and counts for badges (`phrasalRounds`, `phrasalPerfect`, `phrasalRight` from `phrasal_progress`);
  played to the end it is a played result (`played_results`) and a `phrasalRounds` round even with every answer wrong
  (Vadym, 2026-12-30).
- Strings: `src/locales/en/phrasal-verbs.ts` is the reference, `src/locales/uk/phrasal-verbs.ts` has the same keys. A test
  fails on hard-coded visible text in `components/`.
