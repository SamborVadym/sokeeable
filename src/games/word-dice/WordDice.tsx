import { ClassPage } from './components/ClassPage';
import { DuelPage } from './components/DuelPage';
import { SoloGame } from './components/SoloGame';
import { useClassId } from '../../hooks/useClassId';
import { useDuelId } from './hooks/useDuelId';
import { GameTitle } from '../../components/GameTitle';

/** Word Dice: roll 16 letter dice and make English words from them in 3 minutes. `?duel=<id>` opens a duel, `?class=<id>` a class game. */
export const WordDice = () => {
  const duelId = useDuelId();
  const classId = useClassId();
  return (
    <div data-game="word-dice" className="flex flex-col gap-3 sm:gap-6">
      <GameTitle>Word Dice</GameTitle>
      {classId && <ClassPage key={classId} id={classId} />}
      {!classId && duelId && <DuelPage key={duelId} id={duelId} />}
      {!classId && !duelId && <SoloGame />}
    </div>
  );
};
