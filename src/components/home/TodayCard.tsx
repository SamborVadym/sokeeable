import type { DailyWordResult } from '../../types/dailyWord';
import type { ReviewSummary } from '../../types/review';
import type { DailyProgress } from '../../types/stats';
import { useI18n } from '../../hooks/useI18n';
import { useResetTimes } from '../../hooks/useResetTimes';
import { cardClass } from '../../utils/cardClass';
import { ButtonLink } from '../Button';

type Props = { progress: DailyProgress | null; review?: ReviewSummary | null; dailyWord?: DailyWordResult | null };

/** For a signed-in player, beside the welcome: the streak, today's games toward the goal, saved words to review and the word of the day (once it is done, how it went and a practice round instead). */
export const TodayCard = ({ progress, review = null, dailyWord = null }: Props) => {
  const { t } = useI18n();
  const { day } = useResetTimes();
  const done = progress ? Math.min(progress.today, progress.goal) : 0;
  return (
    <section aria-labelledby="today-title" className={`${cardClass('hero')} flex flex-col gap-4`}>
      <h2 id="today-title" className="text-lg font-extrabold text-slate-100">
        {t('today.title')}
      </h2>
      {progress && (
        <>
          <div className="grid grid-cols-2 gap-3">
            <p className={`${cardClass('tile')} flex flex-col gap-1 p-4`}>
              <span className="flex items-center gap-1.5 text-3xl font-extrabold text-slate-100">
                <span aria-hidden="true" className="text-2xl">
                  🔥
                </span>
                {progress.streak}
              </span>
              <span className="text-sm text-slate-300">{t('today.streak')}</span>
            </p>
            <p className={`${cardClass('tile')} flex flex-col gap-1 p-4`}>
              <span className="text-3xl font-extrabold text-slate-100">
                {progress.today} <span className="text-lg font-bold text-slate-400">{t('today.of', { goal: progress.goal })}</span>
              </span>
              <span className="text-sm text-slate-300">{t('today.games')}</span>
            </p>
          </div>
          <div className="flex flex-col gap-2">
            <progress value={done} max={progress.goal} aria-label={t('today.goalLabel')} className="h-2.5 w-full accent-amber-400" />
            <p className="text-sm text-slate-300">
              {done >= progress.goal ? t('today.done') : t('today.left', { count: progress.goal - done })}
              {!progress.playedToday && progress.streak > 0 && <span className="text-amber-400"> {t('today.keep')}</span>}
            </p>
          </div>
        </>
      )}
      {review && (
        <div className={`${cardClass('tile')} flex flex-wrap items-center gap-3 p-4`}>
          <span aria-hidden="true" className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-amber-400/15 text-2xl ring-1 ring-amber-400/30">
            🔖
          </span>
          <div className="flex min-w-40 flex-1 flex-col gap-0.5">
            <h3 className="font-bold text-slate-100">{t('today.review')}</h3>
            <p className="text-sm text-slate-300">{review.due > 0 ? t('today.reviewDue', { count: review.due }) : t('today.reviewDone')}</p>
          </div>
          {review.due > 0 && (
            <ButtonLink to="/word-builder?play=review" variant="secondary" size="sm" aria-label={t('today.reviewPlayLabel')}>
              {t('today.reviewPlay')}
            </ButtonLink>
          )}
        </div>
      )}
      <div className={`${cardClass('tile')} flex flex-wrap items-center gap-3 p-4`}>
        <span aria-hidden="true" className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-cyan-400/15 text-2xl ring-1 ring-cyan-400/30">
          🔠
        </span>
        <div className="flex min-w-40 flex-1 flex-col gap-0.5">
          <h3 className="font-bold text-slate-100">{t('today.word')}</h3>
          {dailyWord ? (
            <p className="text-sm text-slate-300">
              <span aria-hidden="true" className="text-emerald-400">
                ✓{' '}
              </span>
              {dailyWord.solved ? t('today.wordSolved', { count: dailyWord.tries }) : t('today.wordMissed')} {t('today.wordNext', { time: day })}
            </p>
          ) : (
            <p className="text-sm text-slate-300">{t('today.wordText')}</p>
          )}
        </div>
        {dailyWord ? (
          <ButtonLink to="/guess-the-word?play=round" variant="secondary" size="sm" aria-label={t('today.wordPracticeLabel')}>
            {t('today.wordPractice')}
          </ButtonLink>
        ) : (
          <ButtonLink to="/guess-the-word" variant="secondary" size="sm" aria-label={t('today.wordPlayLabel')}>
            {t('today.wordPlay')}
          </ButtonLink>
        )}
      </div>
    </section>
  );
};
