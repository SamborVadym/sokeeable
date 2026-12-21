import { DuelPage } from './components/DuelPage';
import { SoloGame } from './components/SoloGame';
import { useDuelId } from './hooks/useDuelId';

/** Word Dice: roll 16 letter dice and make English words from them in 3 minutes. `?duel=<id>` opens a duel. */
export const WordDice = () => {
  const duelId = useDuelId();
  return (
    <div data-game="word-dice" className="flex flex-col gap-3 sm:gap-6">
      <h1 className="text-2xl font-extrabold sm:text-3xl text-slate-100">Word Dice</h1>
      {duelId ? <DuelPage key={duelId} id={duelId} /> : <SoloGame />}
    </div>
  );
};
