import { MascotCheer } from '../../../components/MascotCheer';
import { cheerMood } from '../../../utils/mascot';
import { HomeButton } from '../../../components/HomeButton';
import { SpeedChart } from './SpeedChart';
import type { ChartLayout } from '../types/chart';
import type { TestStats } from '../types/results';
import { useI18n } from '../hooks/useI18n';
import { Button } from '../../../components/Button';

interface ResultsProps {
  stats: TestStats;
  isNewBest: boolean;
  /** Raw WPM equals WPM when wrong keys are never accepted, so it is shown only without stop on error. */
  showRawWpm: boolean;
  chart: ChartLayout | null;
  /** A new text, its countdown starting at once. */
  onPlayAgain: () => void;
}

export const Results = ({ stats, isNewBest, showRawWpm, chart, onPlayAgain }: ResultsProps) => {
  const { t } = useI18n();
  return (
    <section aria-label={t('results.title')} className="flex flex-col gap-6">
      <MascotCheer mood={cheerMood(isNewBest || stats.accuracy >= 90)} seed={stats.wpm} />
      {isNewBest && <p className="text-lg font-semibold text-emerald-400">{t('results.newBest')}</p>}
      <div className="flex flex-wrap items-end gap-10">
        <div>
          <p className="text-sm uppercase tracking-wide text-slate-500">{t('results.wpm')}</p>
          <p data-testid="result-wpm" className="text-6xl font-bold text-amber-400">
            {stats.wpm}
          </p>
        </div>
        <div>
          <p className="text-sm uppercase tracking-wide text-slate-500">{t('results.accuracy')}</p>
          <p data-testid="result-accuracy" className="text-6xl font-bold text-amber-400">
            {stats.accuracy}%
          </p>
        </div>
      </div>
      <dl className="grid grid-cols-2 gap-4 text-slate-300 sm:grid-cols-4">
        {showRawWpm && (
          <div>
            <dt className="text-xs uppercase text-slate-500">{t('results.rawWpm')}</dt>
            <dd className="text-xl">{stats.rawWpm}</dd>
          </div>
        )}
        <div>
          <dt className="text-xs uppercase text-slate-500">{t('results.correctChars')}</dt>
          <dd className="text-xl text-emerald-400">{stats.correctChars}</dd>
        </div>
        <div>
          <dt className="text-xs uppercase text-slate-500">{t('results.mistakes')}</dt>
          <dd className="text-xl text-rose-400">{stats.mistakes}</dd>
        </div>
        <div>
          <dt className="text-xs uppercase text-slate-500">{t('results.time')}</dt>
          <dd className="text-xl">{t('unit.seconds', { count: Math.round(stats.elapsedMs / 1000) })}</dd>
        </div>
      </dl>
      {chart !== null && <SpeedChart layout={chart} />}
      <div className="flex flex-wrap gap-3">
        <Button type="button" onClick={onPlayAgain}>
          {t('results.playAgain')}
        </Button>
        <HomeButton />
      </div>
    </section>
  );
};
