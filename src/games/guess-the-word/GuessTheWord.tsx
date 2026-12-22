import { SoloGame } from './components/SoloGame';

/** Guess the Word: find a hidden 5-letter English word in 6 tries; the word of the day, or practice words. */
export const GuessTheWord = () => (
  <div data-game="guess-the-word" className="flex flex-col gap-3 sm:gap-6">
    <h1 className="text-2xl font-extrabold sm:text-3xl text-slate-100">Guess the Word</h1>
    <SoloGame />
  </div>
);
