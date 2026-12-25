import { GameTitle } from '../../components/GameTitle';
import { PlayFromAddress } from '../../components/PlayFromAddress';
import { useGameStart } from '../../hooks/useGameStart';
import { VerbsIntro } from './components/VerbsIntro';
import { VerbsResults } from './components/VerbsResults';
import { VerbsRound } from './components/VerbsRound';
import { useIrregularVerbs } from './hooks/useIrregularVerbs';

/** Irregular Verbs: see a verb, type its past simple and past participle in 15 seconds. */
export const IrregularVerbs = () => {
  const game = useIrregularVerbs();
  const { phase } = game.state;
  const atStart = phase === 'intro' || phase === 'loading';
  useGameStart(atStart);
  return (
    <div data-game="irregular-verbs" className="flex flex-col gap-3 sm:gap-6">
      <GameTitle>Irregular Verbs</GameTitle>
      <PlayFromAddress onStart={game.start} />
      {atStart && <VerbsIntro game={game} />}
      {(phase === 'playing' || phase === 'failed') && <VerbsRound game={game} />}
      {phase === 'finished' && <VerbsResults game={game} />}
    </div>
  );
};
