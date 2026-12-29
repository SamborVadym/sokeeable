# Typing Speed Test module

A typing speed test: pick a text and a time, type, and see WPM and accuracy. It is a module of Sokeeable (`src/games/typing-speed-test`, route `/typing-speed-test`), moved in from the standalone Typing Speed Test repo (copied from its `main`, db0964e). The repo-wide conventions are in the root `CLAUDE.md`.

This file holds only what you can't learn from the code. Don't add a map of the folders or a list of commands: read the code, `package.json` and `.github/workflows/` instead. If a rule can be checked by oxlint, TypeScript, Jest or CI, put it there and not here (that is why arrow functions and "sessionStorage, never localStorage" are lint rules, not lines in this file).

## How Vadym wants the code

- Components only render. State, effects and event handlers go into a custom hook in `src/hooks/`; pure logic goes into `src/utils/` and gets unit tests. When a component starts to hold logic, move it out.
- Types live in `src/types/`, one file per domain (`session`, `results`, `settings`, `certificate`, …), and are imported from there. Only a component's own props (and class state) type stays in the component file, and only while no other file uses it. Before adding a type, check `src/types/` for one that already fits.
- Tests use Jest, not Vitest. They live in the top-level `test/` folder, mirroring `src/` (`src/utils/x.ts` → `test/utils/x.test.ts`), never next to the code. A test placed in `src/` is silently not run.
- Keep coverage at 95% or more; CI fails below the thresholds in `jest.config.js`.
- Don't add a dependency without saying why.

## Product decisions

- Client-only: no backend, accounts or shared leaderboard unless Vadym asks.
- WPM counts 5 characters as a word and only correct characters; raw WPM counts all typed ones. Accuracy counts every keystroke, so a fixed mistake still lowers it.
- Texts: short paragraphs (the default) and common words with punctuation and numbers. Vadym dropped the plain Words mode and the 15s time (times are 30/45/60s, 60s is the default). Paragraphs are written for this app (`src/data/words.ts`). Don't copy quotes or text from books, songs or other sites. A paragraph break is typed as a space, not Enter.
- No repeats (Vadym): a new paragraphs text opens with a paragraph this tab hasn't typed lately. A finished test (not practice) remembers the paragraphs the typist reached (`typedParagraphs`, `typing-speed-test:recent`); `generateParagraphs` puts them last in its first pass. The list is read when the seed is made, so the text never changes while typing.
- "Stop on error" is on by default (Vadym's choice): a wrong key is counted but not accepted, so the caret waits for the right letter.
- Certificate: drawn on a canvas and saved as a PDF with jsPDF (loaded only on click). It is in English, and names must be English letters (Vadym's choice); a curly apostrophe (O’Neil, as a phone types it) is made straight. It is a personal result, not a verifiable certificate.
- After a test the results list the words with mistakes and the letters missed most. "Practice these words" builds a text from those words; practice runs are not saved to history and give no certificate.
- The theme is Sokeeable's (`data-theme` on `<html>`). The game has its own light shades (the oklch slate scale it was designed with), applied by a rule scoped to `[data-game='typing-speed-test']` in `src/index.css`; the game's root `<div>` carries that attribute. Use slate/amber/emerald/rose colours.
- Phones: below 640px the text box shows 4 shorter lines so it stays visible above the on-screen keyboard; on touch screens the typing area scrolls to the top on focus, and the Esc tip is hidden. Real phone keyboards (IME, autocorrect) can't be tested in CI; check them on a device.
- The timer never starts on a key press (Vadym: one stray key must not start it). "Start typing" (or Enter) runs a 3-second countdown, then the timer starts and typing begins; keys before that are ignored. Esc, Restart, New text and any setting change cancel back to the Start button.
- "Play again" on the results (next to Home) and "Practice these words" count as a click on Start: they make the new text and run its countdown at once (`launch` in `useTypingTest`).
- "End game" (during the countdown or the test) asks first, then shows the end screen with how far the test got, marked as not counted: no history row, no checked run, no certificate or sharing (`endEarly`). While it asks, a test the browser times stands still (signed out, practice); a checked test keeps running, since the database keeps its clock (`useEndTest`, `pause`).
- Settings, text size, certificate names and results history live in `sessionStorage` (keys `typing-speed-test:*`), so they last for one browser tab.

## In Sokeeable

- The game's own theme switch is gone; only the text size is left in its appearance bar (`useAppearance`).
- The interface is in Ukrainian and English: the texts are `src/locales/{en,uk}/typing-speed-test.ts` (the shared locales folder), the text to type, the game title and the certificate PDF stay English. A test fails on hard-coded visible text in `components/`.
- The certificate is Sokeeable-branded ("SOKEEABLE" above the title; footer "Sokeeable Typing Speed Test · samborvadym.github.io/sokeeable"; file `sokeeable-typing-certificate-<name>.pdf`).
- Signed in with a first name in the profile (Vadym): "Get certificate" makes the PDF at once from the profile name, no form; the last name is optional. Ukrainian is transliterated with the official national system (`src/utils/transliterate.ts`, as in passports). If a name still has letters with no English spelling, the form opens, started from the transliterated name. Signed out, or no first name in the profile: the form as before.
- Loaded on demand by the registry (`lazy`); `jspdf` is a dependency of Sokeeable now and loads only when "Get certificate" is clicked.

## Results in the account

- Signed in, a test is a **checked run** (`typing_runs`, migration `20261218130000_typing_runs.sql`), like the Grammar Quiz and Traps: `useTypingRun` starts one on the server when the countdown begins (`start_typing_run`, with the text, length, variant and "stop on error"), and when the test ends `useHistory.record` sends what was typed and the key counts (`finish_typing_run`). The database keeps the clock (the run began 3 seconds before the timer, so at least the test's length must have passed), works out wpm, raw wpm and accuracy from the text and the typed letters itself, and writes the `typing_tests` row. The browser never sends a score; the result on screen is replaced by the database's numbers when the check comes back (they can differ by a point from the browser's). The run's name is made by the browser (`newClientId`) and is the test's `client_id`, so a test is never counted twice.
- What the database refuses: a text that doesn't look like the game's (length, characters, enough different words, no word making up much of it; `typing_text_ok`), a test whose time isn't up (unless the whole text was typed), typing above 250 wpm or 20 keys a second, letters that aren't the text with "stop on error", counts that don't add up. It can't know the text is the game's own (it is built in the browser from public word lists) or that a person typed it, so a script typing a real text at a human speed still scores; boards also ignore above 180 wpm and under 80% accuracy.
- Only a checked run puts a test on a leaderboard or in a league. The browser may add typing tests only as "sent later" (`deferred`), which is what happens signed out, offline, or when the check refuses (`useHistory.record` then keeps it with the run's name). Tests written before runs existed were marked `deferred` by the migration. Practice runs are never checked or saved.
- Every finished test (not practice) is also stored through Sokeeable's `useRecordResult` when it is not checked (`useHistory.record`): signed out it waits in the tab and joins the account on sign-in (as "sent later": in your history, never on leaderboards). `toTestRecord` keeps the values inside the database's limits.
- Signed in, the history and best come from the account's tests (`useAppStore().tests`), so they follow the player to every device; the best is over every test in the account, the list shows the last 10. Signed out, `typing-speed-test:history` is used as before.
- A test that ends before its time (text finished) is timed from the end of the countdown and must still be a speed a person can type.

- A leaderboard's button opens the test with its length and starts the countdown at once (`/typing-speed-test?seconds=60&play=round`): `useDurationFromAddress` sets it for this visit only (`chooseDurationOnce`), without changing the saved settings; picking a length yourself clears it.
