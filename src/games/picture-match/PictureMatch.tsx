import { PlayFromAddress } from '../../components/PlayFromAddress';
import { EndGameButton } from '../../components/EndGameButton';
import { PictureIntro } from './components/PictureIntro';
import { PictureResults } from './components/PictureResults';
import { PictureRound } from './components/PictureRound';
import { useI18n } from './hooks/useI18n';
import { usePictureMatch } from './hooks/usePictureMatch';
import { useGameStart } from '../../hooks/useGameStart';
import { GameTitle } from '../../components/GameTitle';

/** Picture Match, for kids: a picture and three English words; tap the right one. No clock. */
export const PictureMatch = () => {
  const game = usePictureMatch();
  const { t } = useI18n();
  const { picture } = game;
  useGameStart(game.phase === 'intro' || game.phase === 'loading');
  return (
    <div ref={game.topRef} data-game="picture-match" className="flex scroll-mt-4 flex-col gap-6">
      <GameTitle>Picture Match</GameTitle>
      <PlayFromAddress onStart={game.start} />
      {(game.phase === 'intro' || game.phase === 'loading') && (
        <PictureIntro
          settings={game.settings}
          loading={game.phase === 'loading'}
          onGroup={game.pickGroup}
          onSound={game.toggleSound}
          onStart={game.start}
        />
      )}
      {picture && (
        <>
          <PictureRound
            picture={picture}
            step={game.step}
            total={game.total}
            stars={game.stars}
            wrong={game.wrong}
            answer={game.answer}
            checking={game.checking}
            failed={game.failed}
            canListen={game.canListen}
            onPick={game.pick}
            onListen={game.listen}
            onNext={game.next}
            onNewRound={game.start}
          />
          <div className="flex justify-center">
            <EndGameButton {...game.end} text={t('end.text')} />
          </div>
        </>
      )}
      {game.phase === 'finished' && <PictureResults named={game.named} stars={game.stars} account={game.account} ended={game.ended} onPlayAgain={game.start} />}
    </div>
  );
};
