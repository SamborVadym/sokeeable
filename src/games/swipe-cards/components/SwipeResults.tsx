import { ResultShare } from '../../../components/ResultShare';
import { gameShareUrl } from '../../../utils/resultShare';
import { MascotCheer } from '../../../components/MascotCheer';
import { useCountUp } from '../../../hooks/useCountUp';
import { cheerMood, goodShare } from '../../../utils/mascot';
import { Button } from '../../../components/Button';
import { HomeButton } from '../../../components/HomeButton';
import { useI18n } from '../hooks/useI18n';
import type { Finish } from '../types/swipe';
import { resultNoteKey } from '../utils/format';
import { ChallengeButton, type Challenge } from './ChallengeButton';
import { MistakeList } from './MistakeList';

/** `finish` is null when the result couldn't be read (the counts of the round in the browser are shown). */
type Props = { finish: Finish | null; correct: number; wrong: number; ended: boolean; online: boolean; signedIn: boolean; challenge: Challenge; onAgain: () => void };

/** The end of a solo round: right and wrong answers, the mistakes with the real definitions, and what's next. */
export const SwipeResults = ({ finish, correct, wrong, ended, online, signedIn, challenge, onAgain }: Props) => {
  const { t } = useI18n();
  const shownScore = useCountUp(correct);
  const note = resultNoteKey({ online, signedIn, ended, counted: finish?.counted ?? false, score: correct, best: finish?.best ?? null });
  return (
    <section aria-label={t('results.title')} className="flex flex-col gap-6">
      <MascotCheer mood={cheerMood(goodShare(correct, correct + wrong))} seed={correct} />
      <div className="flex flex-wrap items-end gap-x-10 gap-y-2">
        <p data-testid="swipe-final" className="swipe-pop text-5xl font-black text-emerald-400">
          {t('results.right', { count: shownScore })}
        </p>
        <p className="text-lg text-rose-400">{t('results.wrong', { count: wrong })}</p>
      </div>
      <p data-testid="swipe-note" className={note === 'results.record' ? 'font-semibold text-emerald-400' : 'text-sm text-slate-400'}>
        {t(note, { best: finish?.best ?? 0 })}
      </p>
      {online && !finish && <p className="text-sm text-slate-400">{t('results.failed')}</p>}
      {finish && <MistakeList mistakes={finish.mistakes} />}
      <div className="flex flex-wrap gap-3">
        <Button type="button" onClick={onAgain}>
          {t('results.again')}
        </Button>
        <ChallengeButton challenge={challenge} />
        <HomeButton />
      </div>
      {!ended && <ResultShare title={t('share.title')} result={correct > 0 ? t('share.result', { count: correct }) : null} about={t('share.about')} challenge={t('share.challenge')} url={gameShareUrl('/swipe-cards')} />}
    </section>
  );
};
