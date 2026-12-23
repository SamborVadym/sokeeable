import { DuelPage } from './components/DuelPage';
import { SoloGame } from './components/SoloGame';
import { useDuelId } from './hooks/useDuelId';
import { GameTitle } from '../../components/GameTitle';

/** Swipe Cards: does the definition match the word? Swipe right or left, as many cards as you can in 60 seconds. `?duel=<id>` opens a duel. */
export const SwipeCards = () => {
  const duelId = useDuelId();
  return (
    <div data-game="swipe-cards" className="flex flex-col gap-6">
      <GameTitle>Swipe Cards</GameTitle>
      {duelId ? <DuelPage key={duelId} id={duelId} /> : <SoloGame />}
    </div>
  );
};
