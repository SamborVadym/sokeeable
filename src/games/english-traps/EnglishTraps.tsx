import { TrapsIntro } from './components/TrapsIntro';
import { TrapsResults } from './components/TrapsResults';
import { TrapView } from './components/TrapView';
import { useEnglishTraps } from './hooks/useEnglishTraps';
import { useI18n } from './hooks/useI18n';
import { PlayFromAddress } from '../../components/PlayFromAddress';
import { EndGameButton } from '../../components/EndGameButton';
import { useGameStart } from '../../hooks/useGameStart';
import { GameTitle } from '../../components/GameTitle';

/** English Traps: 10 quick questions on mistakes Ukrainian speakers really make, with an explanation after each. */
export const EnglishTraps = () => {
  const game = useEnglishTraps();
  const { presented, summary } = game;
  const { t } = useI18n();
  useGameStart(game.phase !== 'playing');
  return (
    <div data-game="english-traps" className="flex flex-col gap-6">
      <GameTitle>English Traps</GameTitle>
      <PlayFromAddress onStart={game.start} />
      {game.phase !== 'playing' && <TrapsIntro loading={game.phase === 'loading'} onStart={game.start} />}
      {presented && (
        <TrapView
          presented={presented}
          step={game.step}
          total={game.total}
          picked={game.picked}
          checking={game.checking}
          failed={game.failed}
          streak={game.streak}
          best={game.best}
          isLast={game.step === game.total - 1}
          inEnglish={game.inEnglish}
          onPick={game.pick}
          onNext={game.next}
        />
      )}
      {presented && !summary && (
        <div className="flex justify-center">
          <EndGameButton {...game.end} text={t('end.text')} />
        </div>
      )}
      {summary && <TrapsResults summary={summary} inEnglish={game.inEnglish} onAgain={game.start} />}
    </div>
  );
};
