import { useI18n } from '../hooks/useI18n';
import { useMyLeague } from '../hooks/useMyLeague';
import type { LeagueZone } from '../types/league';
import { buttonCount, buttonKey, groupRows, medalOf, rulesKey, timeLeft, TIER_KEYS } from '../utils/league';
import { Avatar } from './Avatar';
import { ButtonLink } from './Button';
import { cardClass } from '../utils/cardClass';
import { localWeekdayTime } from '../utils/utcClock';
import { LeagueResultDialog } from './league/LeagueResultDialog';
import { TierLadder } from './league/TierBadge';

type Props = { id: string };

const ZONE_CLASS: Readonly<Record<LeagueZone, string>> = {
  up: 'border-l-4 border-emerald-400',
  down: 'border-l-4 border-rose-400',
  stay: 'border-l-4 border-transparent',
};

const DIVIDER = {
  up: { key: 'league.promotionZone', className: 'text-emerald-400', arrow: '▲' },
  down: { key: 'league.demotionZone', className: 'text-rose-400', arrow: '▼' },
} as const;

/** "Ruby league · #8 of 30": your weekly group, the zones that move up and down, and what it takes to climb. Signed in only. */
export const LeagueCard = ({ id }: Props) => {
  const { t, language } = useI18n();
  const { league, avatarOf, closeResult } = useMyLeague();
  if (!league) return null;
  const titleId = `league-${id}`;
  const left = timeLeft(league.endsAt);

  return (
    <section aria-labelledby={titleId} className={`${cardClass('panel')} flex w-full flex-col gap-3`}>
      <h2 id={titleId} className="text-lg font-extrabold text-slate-100">
        {league.tier === null ? t('league.title') : t('league.tierTitle', { tier: t(TIER_KEYS[league.tier]) })}
        {league.place !== null && league.size !== null && (
          <span className="font-normal text-slate-400"> · {t('league.place', { place: league.place, size: league.size })}</span>
        )}
      </h2>
      {league.tier !== null && <TierLadder tier={league.tier} />}
      <p className="text-slate-300">
        {t('league.points', { count: league.points })} · {t(left.unit === 'days' ? 'league.daysLeft' : 'league.hoursLeft', { count: left.count })}
      </p>

      {league.tier === null ? (
        <p className="text-slate-400">{league.hidden ? t('league.hidden') : t('league.join')}</p>
      ) : (
        <>
          <p className="text-sm text-slate-400">{t(rulesKey(league), { up: league.promote, down: league.demote, when: localWeekdayTime(new Date(league.endsAt), language) })}</p>
          <ol className="flex flex-col gap-1">
            {groupRows(league).map((row) =>
              row.kind === 'divider' ? (
                <li key={`zone-${row.zone}`} className={`flex items-center gap-2 px-3 text-xs font-bold uppercase tracking-wide ${DIVIDER[row.zone].className}`}>
                  <span aria-hidden="true">{DIVIDER[row.zone].arrow}</span>
                  {t(DIVIDER[row.zone].key)}
                  <span aria-hidden="true" className="h-px flex-1 bg-current opacity-40" />
                </li>
              ) : (
                <li
                  key={row.entry.place}
                  className={`flex items-center gap-3 rounded-xl px-3 py-1.5 ${ZONE_CLASS[row.zone]} ${row.entry.me ? 'bg-slate-700' : 'bg-slate-900'}`}
                >
                  <span className="w-6 text-right font-bold text-slate-400">{medalOf(row.entry.place) ?? row.entry.place}</span>
                  <Avatar url={avatarOf(row.entry.avatar)} name={row.entry.name ?? ''} className="h-7 w-7 text-xs" />
                  <span className="flex-1 text-slate-100">{row.entry.me ? t('league.you') : (row.entry.name ?? t('league.player'))}</span>
                  <span className="font-bold text-slate-100">{row.entry.points.toLocaleString(language)}</span>
                </li>
              ),
            )}
          </ol>
        </>
      )}

      <ButtonLink to="/word-builder?play=round" className="self-start">
        {t(buttonKey(league), { count: buttonCount(league) })}
      </ButtonLink>
      {league.result && <LeagueResultDialog result={league.result} onClose={closeResult} />}
    </section>
  );
};
