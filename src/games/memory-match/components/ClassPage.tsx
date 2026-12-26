import { ButtonLink } from '../../../components/Button';
import { ClassPanel } from '../../../components/class/ClassPanel';
import { HomeButton } from '../../../components/HomeButton';
import { MascotLoading } from '../../../components/MascotLoading';
import { useI18n as useShellI18n } from '../../../hooks/useI18n';
import { useGameStart } from '../../../hooks/useGameStart';
import { useMemoryClass } from '../hooks/useMemoryClass';
import { useI18n } from '../hooks/useI18n';
import { formatSeconds } from '../utils/board';
import { MemoryBoard } from './MemoryBoard';
import { PairList } from './PairList';

type Props = { id: string };

/** A Memory Match class game: the shared class panel, the student's turn on the class's board, and its words after it. */
export const ClassPage = ({ id }: Props) => {
  // A class game is never the start screen: the back link goes to the game's own start screen.
  useGameStart(false);
  const { t, language } = useI18n();
  const { t: tShell } = useShellI18n();
  const { page, board, back, playing, end, turnFailed, play } = useMemoryClass(id);
  const { game } = page;

  if (playing) return <MemoryBoard board={board} onRetry={play} retryLabel={tShell('classGame.continue')} end={end} endText={t('class.endText')} leaveText={t('class.leaveText')} back={back} />;
  if (page.status === 'loading') return <MascotLoading text={tShell('classGame.loading')} />;

  const finish = board.state.finish;
  return (
    <section aria-label={tShell('classGame.title')} className="flex flex-col gap-6">
      {game ? (
        <ClassPanel
          page={page}
          game={game}
          gameName="Memory Match"
          columns={{
            score: t('class.time'),
            detail: t('class.wrong'),
            // An unfinished board has no time.
            formatScore: (ms) => (ms > 0 ? t('board.seconds', { seconds: formatSeconds(ms, language) }) : '–'),
          }}
          rules={t('class.rules')}
          turn={{ onPlay: play, failed: turnFailed }}
        />
      ) : (
        <p className="text-slate-300">{tShell('classGame.missing')}</p>
      )}
      {finish && <PairList pairs={finish.pairs} lang={board.lang} />}
      <div className="flex flex-wrap gap-3">
        <ButtonLink to="/memory-match?play=round" variant={game?.status === 'done' ? 'primary' : 'secondary'}>
          {t('duel.solo')}
        </ButtonLink>
        <HomeButton />
      </div>
    </section>
  );
};
