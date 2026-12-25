import type { VerbsGame } from '../hooks/useIrregularVerbs';
import { useI18n } from '../hooks/useI18n';

type Props = { game: VerbsGame; running: boolean };
/**
 * The verb's clock: a bar that empties in 15 seconds and the seconds left, turning rose for the last five (the number is
 * there too, so never colour alone). Screen readers hear it once, at five seconds; the bar itself is not read out.
 */
export const VerbClock = ({ game, running }: Props) => {
  const { t } = useI18n();
  const { secondsLeft, timeShare } = game;
  const hurry = secondsLeft <= 5;
  return (
    <div className="flex items-center gap-3">
      <div aria-hidden="true" className="h-2 flex-1 overflow-hidden rounded-full bg-slate-700">
        <div
          data-testid="verbs-clock-bar"
          className={`h-full rounded-full transition-[width] duration-200 ease-linear ${hurry ? 'bg-rose-400' : 'bg-amber-400'}`}
          style={{ width: `${timeShare * 100}%` }}
        />
      </div>
      <p className={`w-12 text-right text-sm font-bold whitespace-nowrap tabular-nums ${hurry ? 'text-rose-300' : 'text-slate-200'}`}>
        <span aria-hidden="true">{t('round.timeShort', { count: secondsLeft })}</span>
        <span className="sr-only">{t('round.time', { count: secondsLeft })}</span>
      </p>
      <output aria-live="polite" className="sr-only">
        {running && secondsLeft === 5 ? t('round.hurry') : ''}
      </output>
    </div>
  );
};
