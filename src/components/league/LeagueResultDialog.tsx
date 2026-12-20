import { useDialog } from '../../hooks/useDialog';
import { useI18n } from '../../hooks/useI18n';
import type { LeagueResult } from '../../types/league';
import { medalOf, nextTier, TIER_KEYS } from '../../utils/league';
import { Button } from '../Button';
import { Dialog } from '../Dialog';
import { LeagueIcon } from './LeagueIcon';
import { TierBadge } from './TierBadge';

type Props = { result: LeagueResult; onClose: () => void };

const TITLE_KEY = { up: 'leagueResult.up', down: 'leagueResult.down', stay: 'leagueResult.stay' } as const;

/** How last week ended, shown once (Duolingo's league results): the place, the medal for a top 3 finish and the new league. */
export const LeagueResultDialog = ({ result, onClose }: Props) => {
  const { t } = useI18n();
  const { dialogRef, focusRef, handleCancel } = useDialog<HTMLButtonElement>(onClose);
  const tier = nextTier(result);
  const medal = medalOf(result.place);
  return (
    <Dialog
      title={t(TITLE_KEY[result.move], { tier: t(TIER_KEYS[tier]) })}
      titleId="league-result-title"
      describedBy="league-result-text"
      dialogRef={dialogRef}
      onCancel={handleCancel}
      onClose={onClose}
      testId="league-result"
    >
      <div className="flex flex-col items-center gap-3 text-center">
        <span className="relative">
          <LeagueIcon tier={tier} className="size-20" />
          {medal && (
            <span aria-hidden="true" className="absolute -right-3 -bottom-1 text-3xl">
              {medal}
            </span>
          )}
        </span>
        <TierBadge tier={tier} />
        <p id="league-result-text" className="text-slate-300">
          {t('leagueResult.text', { place: result.place, size: result.size, tier: t(TIER_KEYS[result.tier]), points: result.points })}
          {medal && ` ${t('leagueResult.top3')}`}
        </p>
        <Button ref={focusRef} onClick={onClose}>
          {t('leagueResult.continue')}
        </Button>
      </div>
    </Dialog>
  );
};
