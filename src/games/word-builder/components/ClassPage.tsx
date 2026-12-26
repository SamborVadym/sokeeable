import { ButtonLink } from '../../../components/Button';
import { ClassPanel } from '../../../components/class/ClassPanel';
import { HomeButton } from '../../../components/HomeButton';
import { MascotLoading } from '../../../components/MascotLoading';
import { useClassGame } from '../../../hooks/useClassGame';
import { useI18n as useShellI18n } from '../../../hooks/useI18n';
import { useI18n } from '../hooks/useI18n';

type Props = {
  id: string;
  /** Starts (or picks up) the student's turn: a checked round on the class's big word. */
  onPlay: () => void;
  /** The turn couldn't start. */
  failed: boolean;
};

/**
 * A Word Builder class game: the shared class panel. The turn itself is the game's own checked round; when it ends the
 * game comes back here, and the class is read again (the wait for the others, or the table).
 */
export const ClassPage = ({ id, onPlay, failed }: Props) => {
  const { t } = useI18n();
  const { t: tShell } = useShellI18n();
  const page = useClassGame(id, false);
  const { game } = page;

  if (page.status === 'loading') return <MascotLoading text={tShell('classGame.loading')} />;
  return (
    <section aria-label={tShell('classGame.title')} className="flex w-full flex-col gap-6">
      {game ? (
        <ClassPanel
          page={page}
          game={game}
          gameName="Word Builder"
          columns={{ score: t('class.words'), detail: t('class.longest') }}
          rules={t('class.rules')}
          turn={{ onPlay, failed }}
        />
      ) : (
        <p className="text-slate-300">{tShell('classGame.missing')}</p>
      )}
      <div className="flex flex-wrap gap-3">
        <ButtonLink to="/word-builder?play=round" variant={game?.status === 'done' ? 'primary' : 'secondary'}>
          {t('duel.solo')}
        </ButtonLink>
        <HomeButton />
      </div>
    </section>
  );
};
