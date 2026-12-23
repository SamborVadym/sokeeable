import { SoloGame } from './components/SoloGame';
import { GameTitle } from '../../components/GameTitle';

/** Guess the Word: find a hidden 5-letter English word in 6 tries; the word of the day, or practice words. */
export const GuessTheWord = () => (
  <div data-game="guess-the-word" className="flex flex-col gap-3 sm:gap-6">
    <GameTitle>Guess the Word</GameTitle>
    <SoloGame />
  </div>
);
