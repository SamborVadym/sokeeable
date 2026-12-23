import { PlayFromAddress } from '../../components/PlayFromAddress';
import { useGameStart } from '../../hooks/useGameStart';
import { ListenIntro } from './components/ListenIntro';
import { ListenResults } from './components/ListenResults';
import { ListenRound } from './components/ListenRound';
import { useListenAndType } from './hooks/useListenAndType';
import { GameTitle } from '../../components/GameTitle';

/** Listen & Type: hear an English word or sentence, type it, and see what you got right. */
export const ListenAndType = () => {
  const game = useListenAndType();
  const { phase } = game.state;
  const atStart = phase === 'intro' || phase === 'loading';
  useGameStart(atStart);
  return (
    <div data-game="listen-and-type" className="flex flex-col gap-3 sm:gap-6">
      <GameTitle>Listen &amp; Type</GameTitle>
      <PlayFromAddress onStart={game.start} />
      {atStart && <ListenIntro game={game} />}
      {(phase === 'playing' || phase === 'failed') && game.state.item && <ListenRound game={game} item={game.state.item} />}
      {phase === 'finished' && <ListenResults game={game} />}
    </div>
  );
};
