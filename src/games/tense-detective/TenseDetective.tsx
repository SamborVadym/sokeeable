import { GameTitle } from '../../components/GameTitle';
import { PlayFromAddress } from '../../components/PlayFromAddress';
import { useGameStart } from '../../hooks/useGameStart';
import { LessonExplain } from './components/LessonExplain';
import { LessonList } from './components/LessonList';
import { TenseResults } from './components/TenseResults';
import { TenseRound } from './components/TenseRound';
import { useTenseDetective } from './hooks/useTenseDetective';

/** Tense Detective: lessons that teach when to use each English tense, each with an explanation and ten situations. */
export const TenseDetective = () => {
  const game = useTenseDetective();
  const { phase } = game.state;
  const atStart = phase === 'intro';
  useGameStart(atStart);
  return (
    <div data-game="tense-detective" className="flex flex-col gap-3 sm:gap-6">
      <GameTitle>Tense Detective</GameTitle>
      <PlayFromAddress onStart={() => game.start(0)} />
      {atStart && <LessonList game={game} />}
      {(phase === 'lesson' || phase === 'loading') && <LessonExplain game={game} />}
      {(phase === 'playing' || phase === 'failed') && game.state.item && <TenseRound game={game} item={game.state.item} />}
      {phase === 'finished' && <TenseResults game={game} />}
    </div>
  );
};
