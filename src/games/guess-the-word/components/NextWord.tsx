import { useI18n } from '../hooks/useI18n';
import { useNextWord } from '../hooks/useNextWord';
import { timeLeft } from '../utils/daily';
import { useResetTimes } from '../../../hooks/useResetTimes';

/** "A new word of the day comes at 02:00 (in 13 h 5 min)", on the player's own clock, shown once today's word is played. */
export const NextWord = () => {
  const { t } = useI18n();
  const { day } = useResetTimes();
  const { hours, minutes } = timeLeft(useNextWord());
  const time = hours > 0 ? t('next.hours', { hours, minutes }) : t('next.minutes', { minutes });
  return (
    <p data-testid="guess-next" className="text-sm font-semibold text-cyan-300">
      {t('next.in', { at: day, time })}
    </p>
  );
};
