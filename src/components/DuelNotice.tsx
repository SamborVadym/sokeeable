import { useDuelNotice } from '../hooks/useDuelAlerts';
import { useI18n } from '../hooks/useI18n';
import type { DuelAlert } from '../types/duelAlerts';
import { cardClass } from '../utils/cardClass';
import { DUEL_GAME_EMOJI, duelRecordPath, duelResultKey, duelScores } from '../utils/duelRecord';
import { Avatar } from './Avatar';
import { ButtonLink } from './Button';
import { ClassNotice } from './class/ClassNotice';
import { DeleteDuelButton } from './DeleteDuelButton';

/**
 * The notice that pops up at the bottom of any page when a duel wants the player: an invitation, their turn, their duel
 * accepted, or a duel that just ended, with a link to it ("Delete" declines an invitation). It never takes the focus and waits while a round
 * is on. The message sits in a live region that is always there, so screen readers hear it when it appears.
 */
export const DuelNotice = () => {
  const { t, language } = useI18n();
  const notice = useDuelNotice();
  const { alert } = notice;

  const message = ({ kind, item }: DuelAlert): string => {
    const person = item.opponent;
    const name = person?.deleted ? t('duels.deletedPlayer') : (person?.name ?? t('duelNotice.player'));
    const game = t(`game.${item.game}.title`);
    if (kind !== 'finished') return t(`duelNotice.${kind}`, { name, game });
    // A decided duel always has its outcome (`duelAlertKind`).
    const result = t(duelResultKey(item.outcome ?? 'draw', item.game), duelScores(item, language));
    return t('duelNotice.finished', { name, game, result });
  };

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-0 z-40 flex flex-col items-center gap-2 px-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] sm:items-end sm:px-5">
      {/* A class game started again (Play again) stands above the duel news. */}
      <ClassNotice />
      {/* Named (a landmark) only while it shows something; the element itself stays, so its live region keeps working. */}
      <section
        aria-label={alert ? t('duelNotice.label') : undefined}
        className={alert ? `${cardClass('notice')} pointer-events-auto flex w-full max-w-sm flex-col gap-3 text-left` : 'contents'}
      >
        <div className="flex items-start gap-3">
          {alert && (
            <Avatar url={notice.avatarOf(alert.item.opponent?.avatar ?? null)} name={alert.item.opponent?.name ?? ''} className="h-9 w-9 text-xs" />
          )}
          <output className="flex-1 text-slate-100">
            {alert && (
              <>
                <span aria-hidden="true">{DUEL_GAME_EMOJI[alert.item.game]} </span>
                {message(alert)}
              </>
            )}
          </output>
          {alert && (
            <button
              type="button"
              onClick={notice.close}
              aria-label={t('duelNotice.close')}
              title={t('duelNotice.close')}
              className="btn btn-icon size-9 shrink-0 bg-slate-700 text-slate-100"
            >
              <svg aria-hidden="true" viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
                <path d="M6 6l12 12M18 6L6 18" />
              </svg>
            </button>
          )}
        </div>
        {alert && (
          <div className="flex flex-wrap items-center gap-2">
            <ButtonLink to={duelRecordPath(alert.item)} variant="primary" size="sm" onClick={notice.close}>
              {t(`duelNotice.open.${alert.kind}`)}
            </ButtonLink>
            {alert.kind === 'invited' && (
              <DeleteDuelButton game={alert.item.game} id={alert.item.id} kind="invited" size="sm" onDeleted={notice.declined} />
            )}
            {notice.more > 0 && (
              <ButtonLink to="/duels?filter=waiting" variant="secondary" size="sm" onClick={notice.closeAll}>
                {t('duelNotice.all')}
              </ButtonLink>
            )}
          </div>
        )}
        {alert && notice.more > 0 && <p className="text-sm text-slate-400">{t('duelNotice.more', { count: notice.more })}</p>}
      </section>
    </div>
  );
};
