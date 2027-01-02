# Tense Detective module

Learn when to use each English tense: seven lessons, each comparing tenses that are easy to mix up, then ten situations.
For each situation the player first says what it means (finished time or connected to now? a habit or right now?),
then picks the sentence whose tense fits, and sees the tense on a timeline with why. A module of Sokeeable
(`src/games/tense-detective`, route `/tense-detective`). The repo-wide conventions are in the root `CLAUDE.md`.

## Product decisions

- Vadym asked for it (2026-12-31, "Add game for learning tenses": he often doesn't know which tense to use, and Grammar
  Quiz only tests). He asked for more examples so it is easier to understand: every tense in a lesson has 4-5 examples
  and its signal words (`data/lessons.ts`). He showed grammarway.com: only used to check that the lessons cover the
  usual rules; every text is written for Sokeeable, never copied.
- How to build each tense (Vadym, 2026-12-31: "formulas, and negatives and questions, in the rules"): every tense card
  shows its formula for the positive, the negative and the question (`formula.<tense>.<form>`, in the explanation's
  language; the English helper words stay English), each with one English example of the same sentence
  (`data/forms.ts`). A formula with two shapes (he / she / it + verb + -s) is split on ` · ` into two lines.
- Lessons, easiest first, by their ids: 7 Present Simple / Past Simple (a player asked for it, 2027-01-02), 1 Present Simple
  / Present Continuous, 2 Past Simple / Past Continuous, 3 Past Simple / Present Perfect, 4 Present Perfect / Present
  Perfect Continuous, 5 the future (will, going to, Present Continuous), 6 Past Perfect / Past Simple, plus a mixed round
  of all of them with no meaning question. `?play=round` starts the mixed round. An id never changes (runs, My Mistakes
  and the tab's recent list keep it), so a new lesson gets the next id and takes its place in `LESSONS`, whose order
  is the start screen's; the number it shows ("Lesson 1") is that place (`lessonNumber`). Each lesson's tenses are also
  in `scripts/tense-detective/build-items.mjs` and `tense_lesson_tenses` in the database (a new lesson also widens the
  lesson checks and `start_tense_run`, as `20270102170000_tense_detective_present_past` did). A new lesson's examples
  and situations are new ones, never a repeat or near repeat of another lesson's.
- Every situation must have exactly one right sentence: the wrong one is the same sentence in the other tense, and the
  situation gives the clue (a finished time, "still", "right now"). Situations and sentences are always English
  (`lang="en"`). The rules, the meaning question, the notes after examples and why follow the interface language at
  every English level (Vadym, 2026-12-31: in the Ukrainian interface the rules showed in English), here and in My
  Mistakes. A note on an example is its own text (`lesson.<id>.note.<tense>`, the example named in `noted`), never
  written into the English example.
- A situation's mark: ✓ solved (meaning and sentence right; in the mixed round the sentence alone), ½ the right sentence
  after a wrong meaning (no point), ✗ the wrong sentence. After the meaning is answered only the picked and the right
  meaning stay once the sentence is in, so the explanation fits on a phone.
- The bank (`scripts/tense-detective/items.txt`, 30 situations a lesson): `npm run build:tense-items -- <migration name>`
  checks it, writes the bundled copy (`data/items.json`) and a migration loading `tense_items`; a test keeps them equal.
  Add lines at the end; a change needs a new migration.
- A round is a server run (`tense_runs`): `start_tense_run(lesson, recent)` deals ten situations (the ones the account
  hasn't had first, the tab's recent ones last, `tense-detective:recent`) one at a time with the sentences in a mixed
  order and no answer; `answer_tense_meaning` checks the meaning, `answer_tense` the sentence and gives the next
  situation. A meaning within 1.5 s of its situation, or a sentence within 1 s of the meaning (2 s of the situation in the
  mixed round), marks the run not paced. End game asks first, closes the run (`end_tense_run`) and shows the answers so
  far; that round doesn't count. Without a server (or when it gives no round) the browser plays from the bundled bank,
  which counts nowhere.
- Counting: an account's round played to the end at a person's pace gives a league point for each situation solved
  (`tense_points`) and counts for badges (`tenseRounds`, `tensePerfect`, `tenseSolved` from `tense_progress`); played to
  the end it is a played result even with every answer wrong. Its board adds up the points (a points board, like
  Phrasal Verbs). A ✗ or ½ goes to My Mistakes as a choice question (`tense_runs_mistakes`); solving it there removes it.
- Accent red (no other game had it), first on the Grammar shelf.
- Strings: `src/locales/en/tense-detective.ts` is the reference, `src/locales/uk/tense-detective.ts` has the same keys. A
  test fails on hard-coded visible text in `components/`.
