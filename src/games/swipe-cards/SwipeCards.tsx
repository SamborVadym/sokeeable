import { ClassPage } from './components/ClassPage';
import { DuelPage } from './components/DuelPage';
import { SoloGame } from './components/SoloGame';
import { useClassId } from '../../hooks/useClassId';
import { useDuelId } from './hooks/useDuelId';
import { GameTitle } from '../../components/GameTitle';

/** Swipe Cards: does the definition match the word? Swipe right or left, as many cards as you can in 60 seconds. `?duel=<id>` opens a duel, `?class=<id>` a class game. */
export const SwipeCards = () => {
  const duelId = useDuelId();
  const classId = useClassId();
  return (
    <div data-game="swipe-cards" className="flex flex-col gap-6">
      <GameTitle>Swipe Cards</GameTitle>
      {classId && <ClassPage key={classId} id={classId} />}
      {!classId && duelId && <DuelPage key={duelId} id={duelId} />}
      {!classId && !duelId && <SoloGame />}
    </div>
  );
};
