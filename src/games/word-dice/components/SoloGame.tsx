import { PlayFromAddress } from '../../../components/PlayFromAddress';
import { useI18n } from '../hooks/useI18n';
import { useWordDice } from '../hooks/useWordDice';
import { DiceBoard } from './DiceBoard';
import { DiceIntro } from './DiceIntro';
import { DiceResults } from './DiceResults';
import { useGameStart } from '../../../hooks/useGameStart';

/** A solo round: the start screen, the dice, then the results. */
export const SoloGame = () => {
  const { t } = useI18n();
  const game = useWordDice();
  const { phase, finish, score, found } = game.round.state;
  useGameStart(phase === 'intro');
  const challenge = { can: game.canChallenge, state: game.duel, limit: game.duelLimit, onChallenge: game.challenge };
  if (phase === 'intro') {
    return (
      <>
        <PlayFromAddress onStart={game.start} />
        <PlayFromAddress play="duel" onStart={game.challenge} />
        <DiceIntro signedIn={game.signedIn} challenge={challenge} onStart={game.start} />
      </>
    );
  }
  if (phase === 'done' || phase === 'ended') {
    return <DiceResults finish={finish} score={score} found={found} ended={phase === 'ended'} online={game.round.online} signedIn={game.signedIn} challenge={challenge} onAgain={game.start} />;
  }
  return <DiceBoard round={game.round} onRetry={game.start} retryLabel={t('board.newRound')} end={game.end} endText={t('end.text')} />;
};
