import { ResultShare } from '../../../components/ResultShare';
import { gameShareUrl } from '../../../utils/resultShare';
import { MascotCheer } from '../../../components/MascotCheer';
import { useCountUp } from '../../../hooks/useCountUp';
import { cheerMood, goodShare } from '../../../utils/mascot';
import { HomeButton } from '../../../components/HomeButton';
import { useI18n } from '../hooks/useI18n';
import type { QuizSummary } from '../types/quiz';
import { formatDuration, topicLabel } from '../utils/quiz';
import { Button } from '../../../components/Button';

type Props = {
  summary: QuizSummary;
  explainIn: 'uk' | 'en';
  onNewQuestions: () => void;
};

export const QuizResults = ({ summary, explainIn, onNewQuestions }: Props) => {
  const { t } = useI18n();
  const shownScore = useCountUp(summary.score);
  return (
    <section aria-label={t('results.title')} className="flex flex-col gap-6">
      <MascotCheer mood={cheerMood(goodShare(summary.score, summary.total))} seed={summary.score} />
      <div className="flex flex-wrap items-end gap-10">
        <p data-testid="quiz-score" className="text-4xl font-bold text-violet-300">
          {t('results.score', { score: shownScore, total: summary.total })}
        </p>
        <p className="text-slate-400">
          {t('results.time')}: {formatDuration(summary.elapsedMs)}
        </p>
      </div>
      {summary.ended ? (
        <p data-testid="quiz-ended" className="text-sm text-slate-400">
          {t('results.ended')}
        </p>
      ) : (
        <>
          <p data-testid="quiz-run-streak" className="font-semibold text-amber-300">
            {t('streak.now', { count: summary.streak })} · {t('streak.best', { count: summary.best })}
          </p>
          <p className="text-sm text-slate-400">{t('streak.carry')}</p>
        </>
      )}
      {summary.missed.length === 0 ? (
        !summary.ended && <p className="text-lg font-semibold text-emerald-400">{t('results.perfect')}</p>
      ) : (
        <div className="flex flex-col gap-3">
          <h2 className="text-lg font-semibold text-slate-100">{t('results.missed')}</h2>
          <ul className="flex flex-col gap-3">
            {summary.missed.map(({ presented, picked }) => (
              <li key={presented.question.id} className="flex flex-col gap-1 rounded-2xl border border-slate-700 bg-slate-800 p-4">
                <p lang="en" className="font-semibold text-slate-100">
                  {presented.question.prompt}
                </p>
                <p lang="en" className="text-rose-300">
                  {t('results.yourAnswer', { answer: presented.options[picked] ?? '' })}
                </p>
                <p lang="en" className="text-emerald-300">
                  {t('results.rightAnswer', { answer: presented.options[presented.correct ?? -1] ?? '' })}
                </p>
                <p className="text-slate-300">{explainIn === 'uk' ? presented.reveal?.explanationUk : presented.reveal?.explanationEn}</p>
              </li>
            ))}
          </ul>
        </div>
      )}
      {summary.topics.length > 0 && (
      <div className="flex flex-col gap-2">
        <h2 className="text-lg font-semibold text-slate-100">{t('results.topics')}</h2>
        <ul className="flex flex-wrap gap-2">
          {summary.topics.map(({ topic, correct, total }) => (
            <li key={topic} className="rounded-full border border-slate-700 px-3 py-1 text-sm text-slate-300">
              {topicLabel(topic)} {correct}/{total}
            </li>
          ))}
        </ul>
      </div>
      )}
      <div className="flex flex-wrap gap-3">
        <Button type="button" onClick={onNewQuestions}>
          {t('results.newQuestions')}
        </Button>
        <HomeButton />
      </div>
      {!summary.ended && <ResultShare title={t('share.title')} result={summary.score > 0 ? t('share.result', { score: summary.score, total: summary.total }) : null} about={t('share.about')} challenge={t('share.challenge')} url={gameShareUrl('/grammar-quiz')} />}
    </section>
  );
};
