import { cardClass } from '../../../utils/cardClass';
import { useI18n } from '../hooks/useI18n';
import type { GuessStats } from '../types/guess';
import { barWidths } from '../utils/format';

type Props = { stats: GuessStats; tries: number | null };

/** The player's numbers: words played and found, the streak of words of the day, and how many tries the found words took. */
export const GuessStatsCard = ({ stats, tries }: Props) => {
  const { t } = useI18n();
  const widths = barWidths(stats.tries);
  const numbers = [
    { label: t('stats.played'), value: stats.played },
    { label: t('stats.found'), value: stats.played === 0 ? '0%' : `${Math.round((stats.solved / stats.played) * 100)}%` },
    { label: t('stats.streak'), value: stats.streak },
    { label: t('stats.bestStreak'), value: stats.bestStreak },
  ];
  return (
    <section aria-label={t('stats.title')} className={`${cardClass('soft')} flex flex-col gap-4`}>
      <h2 className="text-lg font-semibold text-slate-100">{t('stats.title')}</h2>
      <dl className="grid grid-cols-4 gap-2 text-center">
        {numbers.map(({ label, value }) => (
          <div key={label}>
            <dd className="text-2xl font-bold text-slate-100 tabular-nums">{value}</dd>
            <dt className="text-xs text-slate-400">{label}</dt>
          </div>
        ))}
      </dl>
      <div className="flex flex-col gap-1">
        <p className="text-sm text-slate-400">{t('stats.tries')}</p>
        <ol className="flex flex-col gap-1">
          {stats.tries.map((count, index) => (
            // The six rows never move.
            // oxlint-disable-next-line react/no-array-index-key
            <li key={index} className="flex items-center gap-2 text-sm">
              <span className="w-3 text-slate-400 tabular-nums">{index + 1}</span>
              <span
                style={{ width: `${widths[index] ?? 8}%` }}
                className={`rounded-md px-2 text-right font-semibold tabular-nums ${tries === index + 1 ? 'bg-emerald-600 text-white' : 'bg-slate-700 text-slate-100'}`}
              >
                {count}
              </span>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
};
