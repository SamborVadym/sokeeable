import { useI18n } from '../../hooks/useI18n';
import type { VisitDay } from '../../types/visits';
import { barBackground, barPercent, formatVisitDay } from '../../utils/visits';
import { cardClass } from '../../utils/cardClass';

type Props = { days: readonly VisitDay[] };

/** The period day by day, newest first: people, visits (with a bar), pages opened and rounds finished. */
export const VisitDays = ({ days }: Props) => {
  const { t, language } = useI18n();
  const max = Math.max(0, ...days.map((day) => day.visits));
  const number = (value: number) => value.toLocaleString(language);
  return (
    <section className={`${cardClass('soft')} flex flex-col gap-3`}>
      <h2 className="text-lg font-extrabold text-slate-100">{t('visits.days.title')}</h2>
        <table className="w-full text-left text-sm">
          <thead className="sticky top-0 bg-slate-900 text-slate-400">
            <tr>
              <th scope="col" className="py-2 pr-3 font-bold">{t('visits.column.day')}</th>
              <th scope="col" className="py-2 pr-3 text-right font-bold">{t('visits.column.people')}</th>
              <th scope="col" className="py-2 pr-3 font-bold">{t('visits.column.visits')}</th>
              <th scope="col" className="py-2 pr-3 text-right font-bold">{t('visits.column.pages')}</th>
              <th scope="col" className="py-2 text-right font-bold">{t('visits.column.rounds')}</th>
            </tr>
          </thead>
          <tbody>
            {[...days].reverse().map((day) => (
              <tr key={day.day} className="border-t border-slate-800">
                <th scope="row" className="py-2 pr-3 font-normal whitespace-nowrap text-slate-300">{formatVisitDay(day.day, language)}</th>
                <td className="py-2 pr-3 text-right tabular-nums text-slate-300">{number(day.people)}</td>
                {/* The bar behind the number is only a picture of it. */}
                <td className="w-1/2 py-2 pr-3 font-bold tabular-nums text-slate-100" style={barBackground(barPercent(day.visits, max))}>
                  <span className="px-1">{number(day.visits)}</span>
                </td>
                <td className="py-2 pr-3 text-right tabular-nums text-slate-300">{number(day.pages)}</td>
                <td className="py-2 text-right tabular-nums text-slate-300">{number(day.rounds)}</td>
              </tr>
            ))}
          </tbody>
        </table>
    </section>
  );
};
