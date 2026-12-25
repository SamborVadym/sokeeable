import { GameTitle } from '../../components/GameTitle';
import { PlayFromAddress } from '../../components/PlayFromAddress';
import { useGameStart } from '../../hooks/useGameStart';
import { MistakeRound } from './components/MistakeRound';
import { MistakesIntro } from './components/MistakesIntro';
import { MistakesResults } from './components/MistakesResults';
import { useMyMistakes } from './hooks/useMyMistakes';

/** My Mistakes: what you got wrong in Grammar Quiz, English Traps, Sentence Builder, Phrasal Verbs, Irregular Verbs and Listen & Type, until you put it right. */
export const MyMistakes = () => {
  const game = useMyMistakes();
  const { phase, item } = game.state;
  const inRound = (phase === 'playing' || phase === 'failed') && item !== null;
  const atStart = !inRound && phase !== 'finished';
  useGameStart(atStart);
  return (
    <div data-game="my-mistakes" className="flex flex-col gap-3 sm:gap-6">
      <GameTitle>My Mistakes</GameTitle>
      <PlayFromAddress onStart={game.start} ready={game.canPlay && (game.count?.total ?? 0) > 0} />
      {atStart && <MistakesIntro game={game} />}
      {inRound && <MistakeRound game={game} item={item} />}
      {phase === 'finished' && <MistakesResults game={game} />}
    </div>
  );
};
