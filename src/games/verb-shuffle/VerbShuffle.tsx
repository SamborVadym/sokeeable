import { GameTitle } from '../../components/GameTitle';
import { PlayFromAddress } from '../../components/PlayFromAddress';
import { useGameStart } from '../../hooks/useGameStart';
import { VerbIntro } from './components/VerbIntro';
import { VerbResults } from './components/VerbResults';
import { VerbRound } from './components/VerbRound';
import { useVerbShuffle } from './hooks/useVerbShuffle';

/** Verb Shuffle: three sentences in different tenses and the forms of one verb; put each form where it fits. */
export const VerbShuffle = () => {
  const game = useVerbShuffle();
  const { phase, puzzle } = game.state;
  const atStart = phase === 'intro' || phase === 'loading';
  useGameStart(atStart);
  return (
    <div data-game="verb-shuffle" className="flex flex-col gap-3 sm:gap-6">
      <GameTitle>Verb Shuffle</GameTitle>
      <PlayFromAddress onStart={game.start} />
      {atStart && <VerbIntro game={game} />}
      {(phase === 'playing' || phase === 'failed') && puzzle && <VerbRound game={game} puzzle={puzzle} />}
      {phase === 'finished' && <VerbResults game={game} />}
    </div>
  );
};
