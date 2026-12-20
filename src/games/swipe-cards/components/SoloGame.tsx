import { PlayFromAddress } from '../../../components/PlayFromAddress';
import { useI18n } from '../hooks/useI18n';
import { useSwipeCards } from '../hooks/useSwipeCards';
import { SwipeBoard } from './SwipeBoard';
import { SwipeIntro } from './SwipeIntro';
import { SwipeResults } from './SwipeResults';

/** A solo round: the start screen, the cards, then the results. */
export const SoloGame = () => {
  const { t } = useI18n();
  const game = useSwipeCards();
  const { phase, finish, correct, wrong } = game.round.state;
  const challenge = { can: game.canChallenge, state: game.duel, onChallenge: game.challenge };
  if (phase === 'intro') {
    return (
      <>
        <PlayFromAddress onStart={game.start} />
        <SwipeIntro signedIn={game.signedIn} challenge={challenge} onStart={game.start} />
      </>
    );
  }
  if (phase === 'done' || phase === 'ended') {
    return <SwipeResults finish={finish} correct={correct} wrong={wrong} ended={phase === 'ended'} online={game.round.online} signedIn={game.signedIn} challenge={challenge} onAgain={game.start} />;
  }
  return <SwipeBoard round={game.round} onRetry={game.start} retryLabel={t('board.newRound')} end={game.end} endText={t('end.text')} />;
};
