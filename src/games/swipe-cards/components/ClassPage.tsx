import { ButtonLink } from '../../../components/Button';
import { ClassPanel } from '../../../components/class/ClassPanel';
import { HomeButton } from '../../../components/HomeButton';
import { MascotLoading } from '../../../components/MascotLoading';
import { useI18n as useShellI18n } from '../../../hooks/useI18n';
import { useGameStart } from '../../../hooks/useGameStart';
import { useSwipeClass } from '../hooks/useSwipeClass';
import { useI18n } from '../hooks/useI18n';
import { SwipeBoard } from './SwipeBoard';
import { MistakeList } from './MistakeList';

type Props = { id: string };

/** A Swipe Cards class game: the shared class panel, the student's turn on the class's deck, and their mistakes after it. */
export const ClassPage = ({ id }: Props) => {
  // A class game is never the start screen: the back link goes to the game's own start screen.
  useGameStart(false);
  const { t } = useI18n();
  const { t: tShell } = useShellI18n();
  const { page, round, playing, end, turnFailed, play } = useSwipeClass(id);
  const { game } = page;

  if (playing) return <SwipeBoard round={round} onRetry={play} retryLabel={tShell('classGame.continue')} end={end} endText={t('class.endText')} leaveText={t('class.leaveText')} />;
  if (page.status === 'loading') return <MascotLoading text={tShell('classGame.loading')} />;

  const finish = round.state.finish;
  return (
    <section aria-label={tShell('classGame.title')} className="flex flex-col gap-6">
      {game ? (
        <ClassPanel
          page={page}
          game={game}
          gameName="Swipe Cards"
          columns={{ score: t('class.right'), detail: t('class.wrong') }}
          rules={t('class.rules')}
          turn={{ onPlay: play, failed: turnFailed }}
        />
      ) : (
        <p className="text-slate-300">{tShell('classGame.missing')}</p>
      )}
      {finish && <MistakeList mistakes={finish.mistakes} />}
      <div className="flex flex-wrap gap-3">
        <ButtonLink to="/swipe-cards?play=round" variant={game?.status === 'done' ? 'primary' : 'secondary'}>
          {t('duel.solo')}
        </ButtonLink>
        <HomeButton />
      </div>
    </section>
  );
};
