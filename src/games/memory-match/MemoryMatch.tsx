import { DuelPage } from './components/DuelPage';
import { SoloGame } from './components/SoloGame';
import { useDuelId } from './hooks/useDuelId';
import { ClassPage } from './components/ClassPage';
import { useClassId } from '../../hooks/useClassId';
import { GameTitle } from '../../components/GameTitle';

/** Memory Match: flip the cards to find each English word's Ukrainian translation. `?duel=<id>` opens a duel, `?class=<id>` a class game. */
export const MemoryMatch = () => {
  const duelId = useDuelId();
  const classId = useClassId();
  return (
    <div data-game="memory-match" className="flex flex-col gap-6">
      <GameTitle>Memory Match</GameTitle>
      {classId ? <ClassPage key={classId} id={classId} /> : duelId ? <DuelPage key={duelId} id={duelId} /> : <SoloGame />}
    </div>
  );
};
