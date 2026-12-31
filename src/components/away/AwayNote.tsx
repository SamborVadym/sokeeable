import { useI18n } from '../../hooks/useI18n';
import type { TurnAway } from '../../types/turnAway';

type Props = {
  away: TurnAway | null;
  /** The turn is still on: a player away now is "away now", not gone. */
  live?: boolean;
  className?: string;
};

/** How many times and how long a player left the game during their turn, next to their result (duels, class games). */
export const AwayNote = ({ away, live = false, className = '' }: Props) => {
  const { t } = useI18n();
  if (!away) return null;
  return (
    <span className={`flex flex-col text-sm font-normal text-amber-300 ${className}`} data-testid="away-note">
      {away.times > 0 && (
        <span>
          <span aria-hidden="true">⚠ </span>
          {t('away.note', { count: away.times, seconds: away.seconds })}
        </span>
      )}
      {away.gone && (
        <span>
          <span aria-hidden="true">⚠ </span>
          {t(live ? 'away.now' : 'away.gone')}
        </span>
      )}
    </span>
  );
};
