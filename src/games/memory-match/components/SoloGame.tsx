import { PlayFromAddress } from '../../../components/PlayFromAddress';
import { useI18n } from '../hooks/useI18n';
import { useMemoryMatch } from '../hooks/useMemoryMatch';
import { MemoryBoard } from './MemoryBoard';
import { MemoryIntro } from './MemoryIntro';
import { MemoryResults } from './MemoryResults';
import { MemoryEnded } from './MemoryEnded';
import { pairsFound } from '../utils/board';
import { CardBackPicker } from './CardBackPicker';
import { useGameStart } from '../../../hooks/useGameStart';

/** A solo round: the start screen, the board, then the results. */
export const SoloGame = () => {
  const { t } = useI18n();
  const game = useMemoryMatch();
  const { phase, finish } = game.board.state;
  useGameStart(phase === 'intro');
  const challenge = { can: game.canChallenge, state: game.duel, limit: game.duelLimit, onChallenge: game.challenge };
  if (phase === 'intro') {
    return (
      <div className="flex flex-col gap-8">
        <PlayFromAddress onStart={game.start} />
        {/* "Start a new duel": with no language picked yet, the picker asks for one and "Challenge a friend" makes the duel. */}
        <PlayFromAddress play="duel" onStart={game.challenge} />
        <MemoryIntro level={game.level} signedIn={game.signedIn} language={game.language} challenge={challenge} onStart={game.start} />
        <CardBackPicker backs={game.backs} />
      </div>
    );
  }
  if (phase === 'done' && finish) {
    return <MemoryResults finish={finish} lang={game.board.lang} wrong={game.board.state.wrong} flips={game.board.state.flips} online={game.board.online} signedIn={game.signedIn} challenge={challenge} fresh={game.backs.fresh} onAgain={game.start} />;
  }
  if (phase === 'ended') return <MemoryEnded found={pairsFound(game.board.state)} onAgain={game.start} />;
  return <MemoryBoard board={game.board} onRetry={game.start} retryLabel={t('board.newBoard')} end={game.end} endText={t('end.text')} back={game.backs.back} />;
};
