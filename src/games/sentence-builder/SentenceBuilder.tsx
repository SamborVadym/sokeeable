import { BuilderIntro } from './components/BuilderIntro';
import { BuilderResults } from './components/BuilderResults';
import { SentenceBoard } from './components/SentenceBoard';
import { useSentenceBuilder } from './hooks/useSentenceBuilder';
import { useI18n } from './hooks/useI18n';
import { PlayFromAddress } from '../../components/PlayFromAddress';
import { EndGameButton } from '../../components/EndGameButton';
import { useGameStart } from '../../hooks/useGameStart';
import { GameTitle } from '../../components/GameTitle';

/** Sentence Builder: put the shuffled words of 10 English sentences in the right order. */
export const SentenceBuilder = () => {
  const game = useSentenceBuilder();
  const { t } = useI18n();
  useGameStart(game.phase !== 'playing');
  return (
    <div data-game="sentence-builder" className="flex flex-col gap-6">
      <GameTitle>Sentence Builder</GameTitle>
      <PlayFromAddress onStart={game.start} />
      {game.phase !== 'playing' && <BuilderIntro level={game.level} ownLevel={game.ownLevel} loading={game.phase === 'loading'} onStart={game.start} />}
      {game.puzzle && <SentenceBoard game={game} puzzle={game.puzzle} />}
      {game.puzzle && !game.summary && (
        <div className="flex justify-center">
          <EndGameButton {...game.end} text={t('end.text')} />
        </div>
      )}
      {game.summary && <BuilderResults summary={game.summary} canPractice={game.canPractice} onAgain={game.start} onPractise={game.practiseTricky} />}
    </div>
  );
};
