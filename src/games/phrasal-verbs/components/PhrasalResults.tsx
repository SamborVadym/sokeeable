import { Button } from '../../../components/Button';
import { HomeButton } from '../../../components/HomeButton';
import { MascotCheer } from '../../../components/MascotCheer';
import { ResultShare } from '../../../components/ResultShare';
import { UkrainianHelp } from '../../../components/UkrainianHelp';
import { useCountUp } from '../../../hooks/useCountUp';
import { cardClass } from '../../../utils/cardClass';
import { cheerMood, goodShare } from '../../../utils/mascot';
import { gameShareUrl } from '../../../utils/resultShare';
import type { PhrasalGame } from '../hooks/usePhrasalVerbs';
import { useI18n } from '../hooks/useI18n';
import { countNote, praiseKey } from '../utils/results';
import { GapSentence } from './GapSentence';

type Props = { game: PhrasalGame };

/** The end of a round: the score, whether it counts, every sentence with its phrasal verb, Play again and Home. */
export const PhrasalResults = ({ game }: Props) => {
  const { t } = useI18n();
  const { state } = game;
  const { answered, reply } = state;
  const right = answered.filter(({ correct }) => correct).length;
  const shownScore = useCountUp(right);
  const points = reply?.points ?? 0;
  const note = countNote({ ended: state.ended, online: game.online, signedIn: game.signedIn, counted: reply?.counted ?? false, points });
  return (
    <section aria-labelledby="phrasal-results" className="mx-auto flex w-full max-w-xl flex-col gap-5">
      <h2 id="phrasal-results" className="text-2xl font-bold text-slate-100">
        {t('results.title')}
      </h2>
      <MascotCheer mood={cheerMood(goodShare(right, answered.length))} seed={right} />
      <div className={`${cardClass('panel')} flex flex-col gap-1 text-center`}>
        <p data-testid="phrasal-score" className="text-2xl font-black text-pink-300">
          {t('results.score', { right: shownScore, total: state.ended ? answered.length : state.total })}
        </p>
        {!state.ended && <p className="text-slate-300">{t(praiseKey(answered, state.total))}</p>}
        {/* Points earned show under Kee (the shared RoundRewards), as in every game; the other notes say why a round didn't count. */}
        {note !== 'results.points' && (
          <p data-testid="phrasal-note" className="text-sm text-slate-400">
            {t(note, { count: points })}
          </p>
        )}
      </div>
      <div className="flex flex-wrap gap-3">
        <Button onClick={game.start}>{t('results.playAgain')}</Button>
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
                  <span className="sr-only">{item.correct ? t('results.right') : t('results.wrong')}</span>
                </span>
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="break-words text-slate-100">
                    <GapSentence sentence={item.sentence} filled={item.answer} />
                  </span>
                  {!item.correct && (
                    <span className="text-sm break-words text-slate-400">
                      {t('results.youPicked')}{' '}
                      <span lang="en" className="text-rose-300">
                        {item.picked}
                      </span>
                    </span>
                  )}
                  <span className="text-sm text-slate-400">
                    <span lang="en" className="font-semibold text-slate-300">
                      {item.phrase}
                    </span>
                    {' – '}
                    <span lang="en">{item.meaning}</span>
                  </span>
                  <UkrainianHelp>
                    <span lang="uk" className="text-sm text-slate-400">
                      {item.uk}
                    </span>
                  </UkrainianHelp>
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
      {!state.ended && <ResultShare title={t('share.title')} result={right > 0 ? t('share.result', { right, total: state.total }) : null} about={t('share.about')} challenge={t('share.challenge')} url={gameShareUrl('/phrasal-verbs')} />}
    </section>
  );
};
