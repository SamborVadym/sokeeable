import { ResultShare } from '../../../components/ResultShare';
import { gameShareUrl } from '../../../utils/resultShare';
import { MascotCheer } from '../../../components/MascotCheer';
import { useCountUp } from '../../../hooks/useCountUp';
import { cheerMood } from '../../../utils/mascot';
import { Button } from '../../../components/Button';
import { HomeButton } from '../../../components/HomeButton';
import { useI18n } from '../hooks/useI18n';
import type { Finish } from '../types/dice';
import { resultNoteKey } from '../utils/format';
import { ChallengeButton, type Challenge } from './ChallengeButton';
import { WordList } from './WordList';

/** `finish` is null when the words couldn't be read (the score and words of the round in the browser are shown). */
type Props = { finish: Finish | null; score: number; found: readonly string[]; ended: boolean; online: boolean; signedIn: boolean; challenge: Challenge; onAgain: () => void };

/** The end of a solo round: the score, the words with their translations, and what's next. */
export const DiceResults = ({ finish, score, found, ended, online, signedIn, challenge, onAgain }: Props) => {
  const { t } = useI18n();
  const shownScore = useCountUp(score);
  const words = finish?.words ?? [...found].reverse().map((word) => ({ word, uk: null }));
  const note = resultNoteKey({ online, signedIn, ended, counted: finish?.counted ?? false, score, best: finish?.best ?? null });
  return (
    <section aria-label={t('results.title')} className="flex flex-col gap-6">
      <MascotCheer mood={cheerMood(words.length >= 5)} seed={score} />
      <div className="flex flex-wrap items-end gap-x-10 gap-y-2">
        <p data-testid="dice-final" className="dice-pop text-5xl font-black text-teal-300">
          {t('results.score', { count: shownScore })}
        </p>
        <p className="text-lg text-slate-300">{t('results.wordCount', { count: words.length })}</p>
      </div>
      <p data-testid="dice-note" className={note === 'results.record' ? 'font-semibold text-emerald-400' : 'text-sm text-slate-400'}>
        {t(note, { best: finish?.best ?? 0 })}
      </p>
      {online && !finish && <p className="text-sm text-slate-400">{t('results.failed')}</p>}
      <WordList words={words} />
      <div className="flex flex-wrap gap-3">
        <Button type="button" onClick={onAgain}>
          {t('results.again')}
        </Button>
        <ChallengeButton challenge={challenge} />
        <HomeButton />
      </div>
      {!ended && <ResultShare title={t('share.title')} result={score > 0 ? t('share.result', { count: score }) : null} about={t('share.about')} challenge={t('share.challenge')} detail={t('share.did', { count: words.length })} url={gameShareUrl('/word-dice')} />}
    </section>
  );
};
