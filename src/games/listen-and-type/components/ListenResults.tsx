import { ResultShare } from '../../../components/ResultShare';
import { gameShareUrl } from '../../../utils/resultShare';
import { MascotCheer } from '../../../components/MascotCheer';
import { useCountUp } from '../../../hooks/useCountUp';
import { cheerMood, goodShare } from '../../../utils/mascot';
import { Button } from '../../../components/Button';
import { HomeButton } from '../../../components/HomeButton';
import { UkrainianHelp } from '../../../components/UkrainianHelp';
import { cardClass } from '../../../utils/cardClass';
import type { ListenGame } from '../hooks/useListenAndType';
import { useI18n } from '../hooks/useI18n';
import { countNote, praiseKey } from '../utils/results';

type Props = { game: ListenGame };

const SIGN = { r: '✓', c: '💡', w: '✗' } as const;
const COLOUR = { r: 'text-emerald-400', c: 'text-emerald-400', w: 'text-rose-300' } as const;

/** The end of a round: the score, whether it counts, every answer with its right text (and 🔊), Play again and Home. */
export const ListenResults = ({ game }: Props) => {
  const { t } = useI18n();
  const { state } = game;
  const { answered, reply } = state;
  const right = answered.filter(({ mark }) => mark !== 'w').length;
  const shownScore = useCountUp(right);
  const clues = answered.filter(({ mark }) => mark === 'c').length;
  const points = reply?.points ?? 0;
  const canSaveMissed = game.canSave && game.missedWords.length !== 0;
  const note = countNote({ ended: state.ended, online: game.online, signedIn: game.signedIn, counted: reply?.counted ?? false, points });
  return (
    <section aria-labelledby="listen-results" className="mx-auto flex w-full max-w-xl flex-col gap-5">
      <h2 id="listen-results" className="text-2xl font-bold text-slate-100">
        {t('results.title')}
      </h2>
      <MascotCheer mood={cheerMood(goodShare(right, answered.length))} seed={right} />
      <div className={`${cardClass('panel')} flex flex-col gap-1 text-center`}>
        <p data-testid="listen-score" className="text-2xl font-black text-indigo-300">
          {t('results.score', { right: shownScore, total: state.ended ? answered.length : state.total })}
        </p>
        {clues > 0 && <p className="text-sm text-slate-300">{t('results.clues', { count: clues })}</p>}
        {!state.ended && <p className="text-slate-300">{t(praiseKey(answered, state.total))}</p>}
        {/* Points earned show under Kee (the shared RoundRewards), as in every game; the other notes say why a round didn't count. */}
        {note !== 'results.points' && (
          <p data-testid="listen-note" className="text-sm text-slate-400">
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
              <li key={item.text} className={`${cardClass('stat')} flex items-start gap-3 px-3 py-2`}>
                <span className={`mt-0.5 font-black ${COLOUR[item.mark]}`}>
                  <span aria-hidden="true">{SIGN[item.mark]}</span>
                  <span className="sr-only">{t(`results.mark.${item.mark}`)}</span>
                </span>
                <span className="flex min-w-0 flex-1 flex-col">
                  <span lang="en" className="font-semibold break-words text-slate-100">
                    {item.text}
                  </span>
                  {item.mark === 'w' && (
                    <span className="text-sm break-words text-slate-400">
                      {t('round.youTyped')}{' '}
                      <span lang="en" className="text-rose-300">
                        {item.typed}
                      </span>
                    </span>
                  )}
                  {item.meaning !== null && !game.translationFirst && (
                    <span lang="en" className="text-sm text-slate-400">
                      {item.meaning}
                    </span>
                  )}
                  {item.uk !== null && game.translationFirst && (
                    <UkrainianHelp>
                      <span lang="uk" className="text-sm text-slate-400">
                        {item.uk}
                      </span>
                    </UkrainianHelp>
                  )}
                </span>
                {!game.noVoice && (
                  <Button
                    size="sm"
                    variant="quiet"
                    className="shrink-0 px-3"
                    aria-label={t('results.listen', { text: item.text })}
                    onClick={() => game.listen(item.text)}
                  >
                    <span aria-hidden="true">🔊</span>
                  </Button>
                )}
              </li>
            ))}
          </ul>
          {canSaveMissed && (
            <div className="flex flex-wrap items-center gap-3">
              <Button size="sm" variant="secondary" disabled={game.saved === 'busy' || game.saved === 'done'} onClick={game.save}>
                {game.saved === 'done' ? t('results.saved') : t('results.save')}
              </Button>
              {game.saved === 'failed' && (
                <span role="alert" className="text-sm text-rose-300">
                  {t('results.saveFailed')}
                </span>
              )}
            </div>
          )}
        </div>
      )}
      {!state.ended && <ResultShare title={t('share.title')} result={right > 0 ? t('share.result', { right, total: state.total }) : null} about={t('share.about')} challenge={t('share.challenge')} url={gameShareUrl('/listen-and-type')} />}
    </section>
  );
};
