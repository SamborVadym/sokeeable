import { useI18n } from '../../hooks/useI18n';
import type { PlatformSummary } from '../../types/stats';
import type { MessageKey } from '../../types/i18n';
import { cardClass } from '../../utils/cardClass';

type Props = { summary: PlatformSummary };

const NUMBERS: ReadonlyArray<{ key: keyof PlatformSummary; label: MessageKey }> = [
  { key: 'players', label: 'platform.players' },
  { key: 'activeToday', label: 'platform.activeToday' },
  { key: 'games', label: 'platform.games' },
  { key: 'wordsFound', label: 'platform.wordsFound' },
];

/** The platform's totals as a row of number tiles. The number is always on top, whatever the label wraps to (reversed column, packed to the top). */
export const PlatformNumbers = ({ summary }: Props) => {
  const { t, language } = useI18n();
  return (
    <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
      {NUMBERS.map(({ key, label }) => (
        <div key={key} className={`${cardClass('soft')} flex flex-col-reverse justify-end gap-1`}>
          <dt className="text-sm leading-snug text-slate-400">{t(label)}</dt>
          <dd className="text-2xl font-extrabold tabular-nums text-slate-100">{summary[key].toLocaleString(language)}</dd>
        </div>
      ))}
    </dl>
  );
};
