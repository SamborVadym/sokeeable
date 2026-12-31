import { Button } from '../../../components/Button';
import { HomeButton } from '../../../components/HomeButton';
import { MascotCheer } from '../../../components/MascotCheer';
import { ResultShare } from '../../../components/ResultShare';
import { useCountUp } from '../../../hooks/useCountUp';
import { cardClass } from '../../../utils/cardClass';
import { cheerMood, goodShare } from '../../../utils/mascot';
import { gameShareUrl } from '../../../utils/resultShare';
import type { VerbGame } from '../hooks/useVerbShuffle';
import { useI18n } from '../hooks/useI18n';
import { countNote, filled, praiseKey, rightCount } from '../utils/results';

type Props = { game: VerbGame };

/** The end of a round: the score, whether it counts, every sentence with its right form and why, Play again and Home. */
export const VerbResults = ({ game }: Props) => {
  const { t, language } = useI18n();
  const { state } = game;
  const { answered, reply } = state;
  const right = rightCount(answered);
  const total = state.ended ? answered.length : state.total * 3;
  const shownScore = useCountUp(right);
  const points = reply?.points ?? 0;
  const note = countNote({ ended: state.ended, online: game.online, signedIn: game.signedIn, counted: reply?.counted ?? false, points });
  const missed = answered.some(({ correct }) => !correct);
  return (
    <section aria-labelledby="verb-results" className="mx-auto flex w-full max-w-xl flex-col gap-5">
      <h2 id="verb-results" className="text-2xl font-bold text-slate-100">
        {t('results.title')}
      </h2>
      <MascotCheer mood={cheerMood(goodShare(right, answered.length))} seed={right} />
      <div className={`${cardClass('panel')} flex flex-col gap-1 text-center`}>
        <p data-testid="verb-score" className="text-2xl font-black text-yellow-300">
          {t('results.score', { right: shownScore, total })}
        </p>
        {!state.ended && <p className="text-slate-300">{t(praiseKey(right, total))}</p>}
        {/* Points earned show under Kee (the shared RoundRewards), as in every game; the other notes say why a round didn't count. */}
        {note !== 'results.points' && (
          <p data-testid="verb-note" className="text-sm text-slate-400">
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
              <li key={item.sentence} className={`${cardClass('stat')} flex items-start gap-3 px-3 py-2`}>
                <span className={`mt-0.5 font-black ${item.correct ? 'text-emerald-400' : 'text-rose-300'}`}>
                  <span aria-hidden="true">{item.correct ? '✓' : '✗'}</span>
                  <span className="sr-only">{item.correct ? t('round.right1') : t('round.wrong1')}</span>
                </span>
                <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                  <span lang="en" className="break-words font-semibold text-slate-100">
                    {filled(item.sentence, item.answer)}
                  </span>
                  {!item.correct && (
                    <span className="text-sm break-words text-slate-400">
                      {t('results.youPut')}{' '}
                      <span lang="en" className="text-rose-300">
                        {item.placed}
                      </span>
                    </span>
                  )}
                  <span className="text-sm text-slate-300">
                    <span lang="en" className="font-semibold">
                      {item.tense}
                    </span>
                    {': '}
                    <span lang={language}>{language === 'uk' ? item.whyUk : item.whyEn}</span>
                  </span>
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
      {!state.ended && <ResultShare title={t('share.title')} result={right > 0 ? t('share.result', { right, total }) : null} about={t('share.about')} challenge={t('share.challenge')} url={gameShareUrl('/verb-shuffle')} />}
    </section>
  );
};
