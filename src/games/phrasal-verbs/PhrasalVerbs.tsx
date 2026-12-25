import { GameTitle } from '../../components/GameTitle';
import { PlayFromAddress } from '../../components/PlayFromAddress';
import { useGameStart } from '../../hooks/useGameStart';
import { PhrasalIntro } from './components/PhrasalIntro';
import { PhrasalResults } from './components/PhrasalResults';
import { PhrasalRound } from './components/PhrasalRound';
import { usePhrasalVerbs } from './hooks/usePhrasalVerbs';

/** Phrasal Verbs: fill the gap in a sentence with the right word (give ___ smoking: up), then learn what the verb means. */
export const PhrasalVerbs = () => {
  const game = usePhrasalVerbs();
  const { phase } = game.state;
  const atStart = phase === 'intro' || phase === 'loading';
  useGameStart(atStart);
  return (
    <div data-game="phrasal-verbs" className="flex flex-col gap-3 sm:gap-6">
      <GameTitle>Phrasal Verbs</GameTitle>
      <PlayFromAddress onStart={game.start} />
      {atStart && <PhrasalIntro game={game} />}
      {(phase === 'playing' || phase === 'failed') && game.state.item && <PhrasalRound game={game} item={game.state.item} />}
      {phase === 'finished' && <PhrasalResults game={game} />}
    </div>
  );
};
