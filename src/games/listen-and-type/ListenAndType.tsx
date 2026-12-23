import { PlayFromAddress } from '../../components/PlayFromAddress';
import { useGameStart } from '../../hooks/useGameStart';
import { ListenIntro } from './components/ListenIntro';
import { ListenResults } from './components/ListenResults';
import { ListenRound } from './components/ListenRound';
import { useListenAndType } from './hooks/useListenAndType';

/** Listen & Type: hear an English word or sentence, type it, and see what you got right. */
export const ListenAndType = () => {
  const game = useListenAndType();
  const { phase } = game.state;
  const atStart = phase === 'intro' || phase === 'loading';
  useGameStart(atStart);
  return (
    <div data-game="listen-and-type" className="flex flex-col gap-3 sm:gap-6">
      <h1 className="text-2xl font-extrabold text-slate-100 sm:text-3xl">Listen &amp; Type</h1>
      <PlayFromAddress onStart={game.start} />
      {atStart && <ListenIntro game={game} />}
      {(phase === 'playing' || phase === 'failed') && game.state.item && <ListenRound game={game} item={game.state.item} />}
      {phase === 'finished' && <ListenResults game={game} />}
    </div>
  );
};
