import { PlayFromAddress } from '../../../components/PlayFromAddress';
import { useI18n } from '../hooks/useI18n';
import { useSwipeCards } from '../hooks/useSwipeCards';
import { SwipeBoard } from './SwipeBoard';
import { SwipeIntro } from './SwipeIntro';
import { SwipeResults } from './SwipeResults';
import { useGameStart } from '../../../hooks/useGameStart';

/** A solo round: the start screen, the cards, then the results. */
export const SoloGame = () => {
  const { t } = useI18n();
  const game = useSwipeCards();
  const { phase, finish, correct, wrong } = game.round.state;
  useGameStart(phase === 'intro');
  const challenge = { can: game.canChallenge, state: game.duel, limit: game.duelLimit, onChallenge: game.challenge };
  if (phase === 'intro') {
    return (
      <>
        <PlayFromAddress onStart={game.start} />
        <PlayFromAddress play="duel" onStart={game.challenge} />
        <SwipeIntro signedIn={game.signedIn} challenge={challenge} onStart={game.start} />
      </>
    );
  }
  if (phase === 'done' || phase === 'ended') {
    return <SwipeResults finish={finish} correct={correct} wrong={wrong} ended={phase === 'ended'} online={game.round.online} signedIn={game.signedIn} challenge={challenge} onAgain={game.start} />;
  }
  return <SwipeBoard round={game.round} onRetry={game.start} retryLabel={t('board.newRound')} end={game.end} endText={t('end.text')} />;
};
