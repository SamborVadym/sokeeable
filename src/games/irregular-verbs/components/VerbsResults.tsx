import { Button } from '../../../components/Button';
import { HomeButton } from '../../../components/HomeButton';
import { MascotCheer } from '../../../components/MascotCheer';
import { ResultShare } from '../../../components/ResultShare';
import { useCountUp } from '../../../hooks/useCountUp';
import { cardClass } from '../../../utils/cardClass';
import { cheerMood, goodShare } from '../../../utils/mascot';
import { gameShareUrl } from '../../../utils/resultShare';
import type { VerbsGame } from '../hooks/useIrregularVerbs';
import { useI18n } from '../hooks/useI18n';
import { countNote, praiseKey } from '../utils/results';

type Props = { game: VerbsGame };

const SIGN = { r: '✓', h: '½', w: '✗', t: '⏱' } as const;
const COLOUR = { r: 'text-emerald-400', h: 'text-amber-300', w: 'text-rose-300', t: 'text-rose-300' } as const;

/** The end of a round: the score, whether it counts, every verb with its three forms, Play again and Home. */
export const VerbsResults = ({ game }: Props) => {
  const { t } = useI18n();
  const { state } = game;
  const { answered, reply } = state;
  const right = answered.filter(({ mark }) => mark === 'r').length;
  const shownScore = useCountUp(right);
  const points = reply?.points ?? 0;
  const note = countNote({ ended: state.ended, online: game.online, signedIn: game.signedIn, counted: reply?.counted ?? false, points });
  return (
    <section aria-labelledby="verbs-results" className="mx-auto flex w-full max-w-xl flex-col gap-5">
      <h2 id="verbs-results" className="text-2xl font-bold text-slate-100">
        {t('results.title')}
      </h2>
      <MascotCheer mood={cheerMood(goodShare(right, answered.length))} seed={right} />
      <div className={`${cardClass('panel')} flex flex-col gap-1 text-center`}>
        <p data-testid="verbs-score" className="text-2xl font-black text-purple-300">
          {t('results.score', { right: shownScore, total: state.ended ? answered.length : state.total })}
        </p>
        {!state.ended && <p className="text-slate-300">{t(praiseKey(answered, state.total))}</p>}
        {/* Points earned show under Kee (the shared RoundRewards), as in every game; the other notes say why a round didn't count. */}
        {note !== 'results.points' && (
          <p data-testid="verbs-note" className="text-sm text-slate-400">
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
            {answered.map((verb) => (
              <li key={verb.base} className={`${cardClass('stat')} flex items-start gap-3 px-3 py-2`}>
                <span className={`mt-0.5 w-5 text-center font-black ${COLOUR[verb.mark]}`}>
                  <span aria-hidden="true">{SIGN[verb.mark]}</span>
                  <span className="sr-only">{t(`results.mark.${verb.mark}`)}</span>
                </span>
                <span className="flex min-w-0 flex-1 flex-col">
                  <span lang="en" className="font-semibold break-words text-slate-100">
                    {verb.base} – {verb.past.join(' / ')} – {verb.participle.join(' / ')}
                  </span>
                  <span lang={game.language.lang ?? undefined} className="text-sm text-slate-400">
                    {verb.translation}
                  </span>
                  {verb.mark !== 'r' && (verb.typedPast !== '' || verb.typedParticiple !== '') && (
                    <span className="text-sm break-words text-slate-400">
                      {t('round.youTyped')}{' '}
                      <span lang="en" className="text-slate-200">
                        {verb.typedPast || '…'}, {verb.typedParticiple || '…'}
                      </span>
                    </span>
                  )}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
      {!state.ended && <ResultShare title={t('share.title')} result={right > 0 ? t('share.result', { right, total: state.total }) : null} about={t('share.about')} challenge={t('share.challenge')} url={gameShareUrl('/irregular-verbs')} />}
    </section>
  );
};
