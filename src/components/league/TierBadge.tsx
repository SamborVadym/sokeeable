import { useI18n } from '../../hooks/useI18n';
import type { LeagueTier } from '../../types/league';
import { ALL_TIERS, TIER_KEYS } from '../../utils/league';
import { LeagueIcon } from './LeagueIcon';

/** A league's icon and name in a small pill. */
export const TierBadge = ({ tier }: { tier: LeagueTier }) => {
  const { t } = useI18n();
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-700 py-0.5 pr-2.5 pl-1.5 text-sm font-bold text-slate-100">
      <LeagueIcon tier={tier} className="size-4" />
      {t(TIER_KEYS[tier])}
    </span>
  );
};

/** The ten leagues in a row, as on Duolingo: the ones reached in their colours, the current one big, the ones above grey. */
export const TierLadder = ({ tier }: { tier: LeagueTier }) => {
  const { t } = useI18n();
  return (
    <ol aria-label={t('league.ladder')} className="flex flex-wrap items-center gap-1.5">
      {ALL_TIERS.map((step) => (
        <li key={step} title={t(TIER_KEYS[step])} aria-current={step === tier ? 'step' : undefined} className="grid place-items-center">
          <LeagueIcon tier={step} locked={step > tier} className={step === tier ? 'size-9' : 'size-6'} />
          <span className="sr-only">{t(TIER_KEYS[step])}</span>
        </li>
      ))}
    </ol>
  );
};
