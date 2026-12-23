import { useI18n } from '../../hooks/useI18n';
import type { MessageKey } from '../../types/i18n';
import { barPercent } from '../../utils/visits';
import { cardClass } from '../../utils/cardClass';

type Row = { key: string; label: string; count: number };
type Props = { title: MessageKey; rows: readonly Row[]; note?: MessageKey };

/** A titled list of counts, most first, each with a bar (the bar is only a picture: the number is the text). */
export const VisitBars = ({ title, rows, note }: Props) => {
  const { t, language } = useI18n();
  const max = Math.max(0, ...rows.map((row) => row.count));
  return (
    <section className={`${cardClass('soft')} flex flex-col gap-3`}>
      <h2 className="text-lg font-extrabold text-slate-100">{t(title)}</h2>
      {note && <p className="text-sm text-slate-400">{t(note)}</p>}
      {rows.length === 0 ? (
        <p className="text-slate-400">{t('visits.empty')}</p>
      ) : (
        <ul className="flex flex-col gap-2">
          {rows.map((row) => (
            <li key={row.key} className="flex flex-col gap-1">
              <div className="flex justify-between gap-3 text-sm">
                <span className="text-slate-300">{row.label}</span>
                <span className="font-bold tabular-nums text-slate-100">{row.count.toLocaleString(language)}</span>
              </div>
              <div aria-hidden="true" className="h-2 rounded-full bg-slate-800">
                <div className="h-2 rounded-full bg-amber-400" style={{ width: `${barPercent(row.count, max)}%` }} />
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
};
