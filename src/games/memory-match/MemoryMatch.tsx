import { DuelPage } from './components/DuelPage';
import { SoloGame } from './components/SoloGame';
import { useDuelId } from './hooks/useDuelId';
import { GameTitle } from '../../components/GameTitle';

/** Memory Match: flip the cards to find each English word's Ukrainian translation. `?duel=<id>` opens a duel. */
export const MemoryMatch = () => {
  const duelId = useDuelId();
  return (
    <div data-game="memory-match" className="flex flex-col gap-6">
      <GameTitle>Memory Match</GameTitle>
      {duelId ? <DuelPage key={duelId} id={duelId} /> : <SoloGame />}
    </div>
  );
};
