import { ResultShare } from '../../../components/ResultShare';
import { gameShareUrl } from '../../../utils/resultShare';
import { MascotCheer } from '../../../components/MascotCheer';
import { useCountUp } from '../../../hooks/useCountUp';
import { cheerMood, goodShare } from '../../../utils/mascot';
import { UkrainianHelp } from '../../../components/UkrainianHelp';
import { HomeButton } from '../../../components/HomeButton';
import { useI18n } from '../hooks/useI18n';
import type { BuilderSummary } from '../types/sentences';
import { formatDuration, sentenceText, toSeconds, topicLabel } from '../utils/builder';
import { Button } from '../../../components/Button';

type Props = { summary: BuilderSummary; canPractice: boolean; onAgain: () => void; onPractise: () => void };

export const BuilderResults = ({ summary, canPractice, onAgain, onPractise }: Props) => {
  const { t, language } = useI18n();
  const shownScore = useCountUp(summary.solved);
  return (
    <section aria-label={t('results.title')} className="flex flex-col gap-6">
      <MascotCheer mood={cheerMood(goodShare(summary.firstTry, summary.total))} seed={summary.firstTry} />
      <div className="flex flex-wrap items-end gap-x-10 gap-y-2">
        <p data-testid="builder-score" className="text-4xl font-bold text-sky-300">
          {t('results.solved', { solved: shownScore, total: summary.total })}
        </p>
        <p className="text-slate-300">{t('results.firstTry', { count: summary.firstTry })}</p>
        <p className="text-slate-400">
          {t('results.time')}: {formatDuration(summary.elapsedMs)}
        </p>
        <p className="text-slate-400">{t('results.average', { seconds: toSeconds(summary.averageMs).toLocaleString(language) })}</p>
      </div>
      {summary.ended ? (
        <p data-testid="builder-ended" className="text-sm text-slate-400">
          {t('results.ended')}
        </p>
      ) : (
        <>
          <p data-testid="builder-run-streak" className="font-semibold text-amber-300">
            {t('streak.now', { count: summary.streak })} · {t('streak.best', { count: summary.best })}
          </p>
          <p className="text-sm text-slate-400">{summary.practice ? t('results.practiceDone') : t('streak.carry')}</p>
        </>
      )}
      {summary.missed.length === 0 ? (
        !summary.ended && <p className="text-lg font-semibold text-emerald-400">{t('results.perfect')}</p>
      ) : (
        <div className="flex flex-col gap-3">
          <h2 className="text-lg font-semibold text-slate-100">{t('results.missed')}</h2>
          <ul className="flex flex-col gap-3">
            {summary.missed.map(({ puzzle, answer, solved }) => (
              <li key={puzzle.id} className="flex flex-col gap-1 rounded-2xl border border-slate-700 bg-slate-800 p-4">
                <p lang="en" className={solved ? 'font-semibold text-slate-100' : 'font-semibold text-emerald-300'}>
                  {sentenceText(answer, puzzle.ending)}
                </p>
                <UkrainianHelp>
                  <p lang="uk" className="text-slate-300">
                    {puzzle.translationUk}
                  </p>
                </UkrainianHelp>
              </li>
            ))}
          </ul>
        </div>
      )}
      {summary.topics.length > 0 && (
      <div className="flex flex-col gap-2">
        <h2 className="text-lg font-semibold text-slate-100">{t('results.topics')}</h2>
        <ul className="flex flex-wrap gap-2">
          {summary.topics.map(({ topic, firstTry, total }) => (
            <li key={topic} className="rounded-full border border-slate-700 px-3 py-1 text-sm text-slate-300">
              {topicLabel(topic)} {firstTry}/{total}
            </li>
          ))}
        </ul>
      </div>
      )}
      <div className="flex flex-wrap gap-3">
        <Button type="button" onClick={onAgain}>
          {t('results.again')}
        </Button>
        {canPractice && summary.missed.length > 0 && (
          <Button type="button" onClick={onPractise} variant="secondary">
            {t('results.practise')}
          </Button>
        )}
        <HomeButton />
      </div>
      {!summary.practice && !summary.ended && <ResultShare title={t('share.title')} result={summary.solved > 0 ? t('share.result', { solved: summary.solved, total: summary.total }) : null} about={t('share.about')} challenge={t('share.challenge')} url={gameShareUrl('/sentence-builder')} />}
    </section>
  );
};
