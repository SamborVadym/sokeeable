import { Button, ButtonLink } from '../../../components/Button';
import { HomeButton } from '../../../components/HomeButton';
import { MascotCheer } from '../../../components/MascotCheer';
import { ResultShare } from '../../../components/ResultShare';
import { useCountUp } from '../../../hooks/useCountUp';
import { cardClass } from '../../../utils/cardClass';
import { cheerMood, goodShare } from '../../../utils/mascot';
import { gameShareUrl } from '../../../utils/resultShare';
import type { MyMistakesGame } from '../hooks/useMyMistakes';
import { useI18n } from '../hooks/useI18n';
import { countNote, praiseKey } from '../utils/results';
import { sentenceText } from '../utils/sentence';

type Props = { game: MyMistakesGame };

/**
 * The end of a round: Kee and what it earned, the score, how many mistakes are left, Next mistakes (or, with none left,
 * the game the round started with) and Home, then every answer with the right one.
 */
export const MistakesResults = ({ game }: Props) => {
  const { t } = useI18n();
  const { state } = game;
  const { answered, reply } = state;
  const right = answered.filter(({ correct }) => correct).length;
  const shownScore = useCountUp(right);
  const total = state.ended ? answered.length : state.total;
  const note = countNote({ ended: state.ended, counted: reply?.counted ?? false, points: reply?.points ?? 0 });
  const left = state.ended ? null : (reply?.left ?? null);
  const firstGame = answered[0]?.item.game ?? 'grammar-quiz';
  return (
    <section aria-labelledby="mistakes-results" className="mx-auto flex w-full max-w-xl flex-col gap-5">
      <h2 id="mistakes-results" className="text-2xl font-bold text-slate-100">
        {t('results.title')}
      </h2>
      <MascotCheer mood={cheerMood(goodShare(right, answered.length))} seed={right} />
      <div className={`${cardClass('panel')} flex flex-col gap-1 text-center`}>
        <p data-testid="mistakes-score" className="text-2xl font-black text-blue-300">
          {t('results.score', { right: shownScore, total })}
        </p>
        {!state.ended && <p className="text-slate-300">{t(praiseKey(right, total))}</p>}
        {left !== null && (
          <p data-testid="mistakes-left" className="text-sm text-slate-300">
            {left > 0 ? t('results.left', { count: left }) : t('results.noneLeft')}
          </p>
        )}
        {/* Points earned show under Kee (the shared RoundRewards), as in every game; the other notes say why a round didn't count. */}
        {note !== null && (
          <p data-testid="mistakes-note" className="text-sm text-slate-400">
            {t(note)}
          </p>
        )}
      </div>
      <div className="flex flex-wrap gap-3">
        {left === 0 ? (
          <ButtonLink to={`/${firstGame}?play=round`}>{t('results.playGame', { game: t(`game.${firstGame}`) })}</ButtonLink>
        ) : (
          <Button onClick={game.start}>{t('results.playAgain')}</Button>
        )}
        <HomeButton />
      </div>
      {answered.length > 0 && (
        <div className="flex flex-col gap-2">
          <h3 className="font-semibold text-slate-100">{t('results.answers')}</h3>
          <ul className="flex flex-col gap-2">
            {answered.map(({ item, correct, reveal, given }) => (
              <li key={item.pos} className={`${cardClass('stat')} flex items-start gap-3 px-3 py-2`}>
                <span className={`mt-0.5 font-black ${correct ? 'text-emerald-400' : 'text-rose-300'}`}>
                  <span aria-hidden="true">{correct ? '✓' : '✗'}</span>
                  <span className="sr-only">{t(correct ? 'results.mark.r' : 'results.mark.w')}</span>
                </span>
                <span className="flex min-w-0 flex-1 flex-col">
                  {item.kind === 'choice' && (
                    <span lang="en" className="break-words text-slate-300">
                      {item.prompt}
                    </span>
                  )}
                  <span lang="en" className="font-semibold break-words text-slate-100">
                    {reveal.kind === 'choice' ? reveal.answer : sentenceText(reveal.words, reveal.ending)}
                  </span>
                  {!correct && (
                    <span className="text-sm break-words text-slate-400">
                      {t('results.youAnswered')}{' '}
                      <span lang="en" className="text-rose-300">
                        {given}
                      </span>
                    </span>
                  )}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
      {!state.ended && <ResultShare lines={[t('share.title'), t('results.score', { right, total })]} url={gameShareUrl('/my-mistakes')} />}
    </section>
  );
};
