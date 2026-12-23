import { DuelPage } from './components/DuelPage';
import { SoloGame } from './components/SoloGame';
import { useDuelId } from './hooks/useDuelId';
import { GameTitle } from '../../components/GameTitle';

/** Word Dice: roll 16 letter dice and make English words from them in 3 minutes. `?duel=<id>` opens a duel. */
export const WordDice = () => {
  const duelId = useDuelId();
  return (
    <div data-game="word-dice" className="flex flex-col gap-3 sm:gap-6">
      <GameTitle>Word Dice</GameTitle>
      {duelId ? <DuelPage key={duelId} id={duelId} /> : <SoloGame />}
    </div>
  );
};
