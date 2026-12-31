import { Button } from '../../../components/Button';
import { HomeButton } from '../../../components/HomeButton';
import { MascotCheer } from '../../../components/MascotCheer';
import { ResultShare } from '../../../components/ResultShare';
import { useCountUp } from '../../../hooks/useCountUp';
import { cardClass } from '../../../utils/cardClass';
import { cheerMood, goodShare } from '../../../utils/mascot';
import { gameShareUrl } from '../../../utils/resultShare';
import type { TenseGame } from '../hooks/useTenseDetective';
import { useI18n } from '../hooks/useI18n';
import { MARK_CLASSES, MARK_SIGNS, countNote, markKey, praiseKey, solvedCount } from '../utils/results';
import { tenseNameKey } from '../utils/keys';

type Props = { game: TenseGame };

/** The end of a round: the score, whether it counts, every situation with its right sentence and why, Play again and Home. */
export const TenseResults = ({ game }: Props) => {
  const { t, explainLanguage } = useI18n();
  const { state } = game;
  const { answered, reply } = state;
  const right = solvedCount(answered);
  const shownScore = useCountUp(right);
  const points = reply?.points ?? 0;
  const note = countNote({ ended: state.ended, online: game.online, signedIn: game.signedIn, counted: reply?.counted ?? false, points });
  const missed = answered.some(({ mark }) => mark !== 'r');
  return (
    <section aria-labelledby="tense-results" className="mx-auto flex w-full max-w-xl flex-col gap-5">
      <h2 id="tense-results" className="text-2xl font-bold text-slate-100">
        {t('results.title')}
      </h2>
      <MascotCheer mood={cheerMood(goodShare(right, answered.length))} seed={right} />
      <div className={`${cardClass('panel')} flex flex-col gap-1 text-center`}>
        <p data-testid="tense-score" className="text-2xl font-black text-red-300">
          {t('results.score', { right: shownScore, total: state.ended ? answered.length : state.total })}
        </p>
        {!state.ended && <p className="text-slate-300">{t(praiseKey(answered, state.total))}</p>}
        {/* Points earned show under Kee (the shared RoundRewards), as in every game; the other notes say why a round didn't count. */}
        {note !== 'results.points' && (
          <p data-testid="tense-note" className="text-sm text-slate-400">
            {t(note, { count: points })}
          </p>
        )}
        {missed && game.online && game.signedIn && <p className="text-sm text-slate-400">{t('results.mistakes')}</p>}
      </div>
      <div className="flex flex-wrap gap-3">
        <Button onClick={game.replay}>{t('results.playAgain')}</Button>
        <HomeButton />
      </div>
      {answered.length > 0 && (
        <div className="flex flex-col gap-2">
          <h3 className="font-semibold text-slate-100">{t('results.answers')}</h3>
          <ul className="flex flex-col gap-2">
            {answered.map((item) => (
              <li key={item.answer} className={`${cardClass('stat')} flex items-start gap-3 px-3 py-2`}>
                <span className={`mt-0.5 font-black ${MARK_CLASSES[item.mark]}`}>
                  <span aria-hidden="true">{MARK_SIGNS[item.mark]}</span>
                  <span className="sr-only">{t(markKey(item.mark))}</span>
                </span>
                <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                  <span lang="en" className="text-sm break-words text-slate-400">
                    {item.situation}
                  </span>
                  <span lang="en" className="break-words font-semibold text-slate-100">
                    {item.answer}
                  </span>
                  {item.mark === 'w' && (
                    <span className="text-sm break-words text-slate-400">
                      {t('results.youPicked')}{' '}
                      <span lang="en" className="text-rose-300">
                        {item.picked}
                      </span>
                    </span>
                  )}
                  <span className="text-sm text-slate-300">
                    <span lang="en" className="font-semibold">
                      {t(tenseNameKey(item.tense))}
                    </span>
                    {': '}
                    <span lang={explainLanguage}>{explainLanguage === 'uk' ? item.whyUk : item.whyEn}</span>
                  </span>
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
      {!state.ended && <ResultShare title={t('share.title')} result={right > 0 ? t('share.result', { right, total: state.total }) : null} about={t('share.about')} challenge={t('share.challenge')} url={gameShareUrl('/tense-detective')} />}
    </section>
  );
};
