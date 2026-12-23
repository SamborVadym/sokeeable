import { PlayFromAddress } from '../../../components/PlayFromAddress';
import { useGameStart } from '../../../hooks/useGameStart';
import { useGuessTheWord } from '../hooks/useGuessTheWord';
import { useI18n } from '../hooks/useI18n';
import { GuessBoard } from './GuessBoard';
import { GuessIntro } from './GuessIntro';
import { GuessResults } from './GuessResults';

/** The start screen, a round, then the word and what's next. */
export const SoloGame = () => {
  const { t } = useI18n();
  const game = useGuessTheWord(t('share.title'), t('share.invite'));
  const { phase, finish } = game.round.state;
  useGameStart(phase === 'intro');
  if (phase === 'intro') {
    return (
      <>
        <PlayFromAddress onStart={game.startPractice} />
        <GuessIntro fromFriend={game.fromFriend} signedIn={game.signedIn} playedToday={game.playedToday} onDaily={game.startDaily} onPractice={game.startPractice} />
      </>
    );
  }
  if (phase === 'done' && finish) {
    return (
      <GuessResults
        finish={finish}
        kept={game.round.state.kept}
        online={game.round.online}
        signedIn={game.signedIn}
        translationFirst={game.translationFirst}
        stats={game.stats}
        save={{ can: game.canSave, state: game.saved, onSave: game.save }}
        share={{ state: game.copied, onCopy: game.share, title: t('share.title'), invite: t('share.invite') }}
        onAgain={game.startPractice}
      />
    );
  }
  return <GuessBoard round={game.round} end={game.end} onRetry={game.startPractice} />;
};
