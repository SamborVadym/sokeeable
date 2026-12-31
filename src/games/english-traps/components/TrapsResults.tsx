import { ResultShare } from '../../../components/ResultShare';
import { gameShareUrl } from '../../../utils/resultShare';
import { MascotCheer } from '../../../components/MascotCheer';
import { useCountUp } from '../../../hooks/useCountUp';
import { cheerMood, goodShare } from '../../../utils/mascot';
import { HomeButton } from '../../../components/HomeButton';
import { useI18n } from '../hooks/useI18n';
import type { TrapsSummary } from '../types/traps';
import { TrapExplanation } from './TrapExplanation';
import { Button } from '../../../components/Button';

type Props = { summary: TrapsSummary; /** Explain in English rather than Ukrainian. */ inEnglish: boolean; onAgain: () => void };

/** The score, how each kind of trap went, and the traps to review; after End game only the traps answered, without sharing. */
export const TrapsResults = ({ summary, inEnglish, onAgain }: Props) => {
  const { t } = useI18n();
  const shownScore = useCountUp(summary.score);
  return (
    <section aria-label={t('results.title')} className="flex flex-col gap-6">
      <MascotCheer mood={cheerMood(goodShare(summary.score, summary.total))} seed={summary.score} />
      <p data-testid="traps-score" className="text-4xl font-bold text-rose-300">
        {t('results.score', { score: shownScore, total: summary.total })}
      </p>
      {summary.ended ? (
        <p data-testid="traps-ended" className="text-sm text-slate-400">
          {t('results.ended')}
        </p>
      ) : (
        <>
          <p data-testid="traps-run-streak" className="font-semibold text-amber-300">
            {t('streak.now', { count: summary.streak })} · {t('streak.best', { count: summary.best })}
          </p>
          <p className="text-sm text-slate-400">{t('streak.carry')}</p>
        </>
      )}
      {summary.missed.length === 0 ? (
        !summary.ended && 
<p className="text-lg font-semibold text-emerald-400">{t('results.perfect')}</p>
      ) : (
        <div className="flex flex-col gap-3">
          <h2 className="text-lg font-semibold text-slate-100">{t('results.missed')}</h2>
          <ul className="flex flex-col gap-3">
            {summary.missed.map(({ presented, picked }) => (
              <li key={presented.trap.id} className="flex flex-col gap-1 rounded-2xl border border-slate-700 bg-slate-800 p-4">
                <p lang="en" className="font-semibold text-slate-100">
                  {presented.trap.prompt}
                </p>
                <p lang="en" className="text-rose-300">
                  {t('results.yourAnswer', { answer: presented.options[picked] ?? '' })}
                </p>
                <p lang="en" className="text-emerald-300">
                  {t('results.rightAnswer', { answer: presented.options[presented.correct ?? -1] ?? '' })}
                </p>
                {presented.reveal && <TrapExplanation reveal={presented.reveal} inEnglish={inEnglish} />}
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
              {t(`topic.${topic}`)} {correct}/{total}
            </li>
          ))}
        </ul>
      </div>
      )}
      <div className="flex flex-wrap gap-3">
        <Button type="button" onClick={onAgain}>
          {t('results.again')}
        </Button>
        <HomeButton />
      </div>
      {!summary.ended && <ResultShare title={t('share.title')} result={summary.score > 0 ? t('share.result', { score: summary.score, total: summary.total }) : null} about={t('share.about')} challenge={t('share.challenge')} url={gameShareUrl('/english-traps')} />}
    </section>
  );
};
