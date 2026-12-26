import { MascotLoading } from '../../../components/MascotLoading';
import { Alert } from '../../../components/Alert';
import { DuelLimitNotice } from '../../../components/DuelLimitNotice';
import { Button, ButtonLink } from '../../../components/Button';
import { GuestPlay } from '../../../components/GuestPlay';
import { HomeButton } from '../../../components/HomeButton';
import { useI18n as useShellI18n } from '../../../hooks/useI18n';
import { cardClass } from '../../../utils/cardClass';
import { useSwipeDuel } from '../hooks/useSwipeDuel';
import { useI18n } from '../hooks/useI18n';
import { SwipeBoard } from './SwipeBoard';
import { DuelInvite } from './DuelInvite';
import { DuelScores } from './DuelScores';
import { MistakeList } from './MistakeList';
import { useGameStart } from '../../../hooks/useGameStart';
import { DeleteDuelButton } from '../../../components/DeleteDuelButton';
import { duelDeleteKind } from '../../../utils/duelRecord';

type Props = { id: string };

/** A duel: who plays whom, the viewer's turn on the shared deck, the invitation link, and the result once both have played. */
export const DuelPage = ({ id }: Props) => {
  // A duel is never the start screen: the back link goes to the game's own start screen.
  useGameStart(false);
  const { t } = useI18n();
  const { t: tShell } = useShellI18n();
  const page = useSwipeDuel(id);
  const { duel } = page;

  if (page.playing) return <SwipeBoard round={page.round} onRetry={page.play} retryLabel={t('duel.continue')} end={page.end} endText={t('end.duelText')} leaveText={t('end.duelLeaveText')} />;
  if (page.status === 'loading') return <MascotLoading text={t('duel.loading')} />;

  const footer = (
    <div className="flex flex-wrap gap-3">
      <ButtonLink to="/swipe-cards?play=round" variant={duel?.status === 'done' ? 'primary' : 'secondary'}>
        {t('duel.solo')}
      </ButtonLink>
      <HomeButton />
    </div>
  );
  if (!duel) {
    return (
      <section className="flex flex-col items-start gap-4">
        <p className="text-slate-300">{t('duel.missing')}</p>
        {footer}
      </section>
    );
  }

  const mine = duel.mine?.turn;
  const canPlay = (duel.status === 'open' || duel.status === 'ready') && (mine === 'ready' || mine === 'playing');
  const waiting = mine === 'done' && duel.status !== 'done' && duel.status !== 'expired';
  const deleteKind = page.signedIn ? duelDeleteKind(duel.status, duel.status === 'done', duel.me !== null) : null;
  const finish = page.round.state.finish;

  return (
    <section aria-label={t('duel.title')} className="flex flex-col gap-6">
      <div className={`${cardClass('panel')} flex flex-col gap-4`}>
        <h2 className="text-xl font-extrabold text-slate-100">{t('duel.title')}</h2>
        <DuelScores duel={duel} />
        {duel.status === 'expired' && <p className="text-slate-400">{t('duel.expired')}</p>}
        {!page.signedIn && duel.status !== 'done' && duel.status !== 'expired' && (
          <div className="flex flex-col items-start gap-3">
            <p className="text-slate-300">{t('duel.signIn')}</p>
            <GuestPlay />
            <p className="text-slate-400">{tShell('guest.or')}</p>
            <Button type="button" variant="secondary" onClick={page.signIn}>
              {t('duel.signInButton')}
            </Button>
          </div>
        )}
        {page.signedIn && duel.me === null && duel.status === 'ready' && <p className="text-slate-400">{t('duel.full')}</p>}
        {page.signedIn && duel.me === null && duel.dailyLimit !== null && <DuelLimitNotice limit={duel.dailyLimit} />}
        {canPlay && (
          <div className="flex flex-col items-start gap-3">
            <p className="max-w-xl text-slate-300">{t('duel.rules')}</p>
            <Button type="button" size="lg" onClick={page.play}>
              {mine === 'playing' ? t('duel.continue') : t('duel.play')}
            </Button>
          </div>
        )}
        {page.turnFailed && <Alert>{t('duel.turnFailed')}</Alert>}
        {waiting && (
          <div className="flex flex-col items-start gap-3">
            <p data-testid="duel-waiting" className="text-slate-300">{t('duel.waiting')}</p>
            <Button type="button" variant="secondary" onClick={page.refresh}>
              {t('duel.refresh')}
            </Button>
          </div>
        )}
        {page.guest && mine === 'done' && (
          <div className="flex flex-col items-start gap-3">
            <p className="text-slate-300">{tShell('guest.keep')}</p>
            <Button type="button" variant="secondary" onClick={page.signIn}>
              {tShell('guest.signUp')}
            </Button>
          </div>
        )}
        {duel.me === 'creator' && duel.status === 'open' && <DuelInvite link={page.link} sender={duel.creator?.name ?? null} />}
        {deleteKind && (
          <div className="flex">
            <DeleteDuelButton game="swipe-cards" id={duel.id} kind={deleteKind} />
          </div>
        )}
      </div>
      {finish && <MistakeList mistakes={finish.mistakes} />}
      {footer}
    </section>
  );
};
