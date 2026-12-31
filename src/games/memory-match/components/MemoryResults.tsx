import { ResultShare } from '../../../components/ResultShare';
import { gameShareUrl } from '../../../utils/resultShare';
import { MascotCheer } from '../../../components/MascotCheer';
import { HomeButton } from '../../../components/HomeButton';
import { Button } from '../../../components/Button';
import { useI18n } from '../hooks/useI18n';
import type { CardBackId, Finish, SecondLanguage } from '../types/memory';
import { formatSeconds } from '../utils/board';
import { resultNoteKey } from '../utils/results';
import { ChallengeButton, type Challenge } from './ChallengeButton';
import { PairList } from './PairList';

type Props = { finish: Finish; lang: SecondLanguage; wrong: number; flips: number; online: boolean; signedIn: boolean; challenge: Challenge; fresh: readonly CardBackId[]; onAgain: () => void };

/** The end of a solo round: the time, the wrong pairs, the best time, the words of the board, and what's next. */
export const MemoryResults = ({ finish, lang, wrong, flips, online, signedIn, challenge, fresh, onAgain }: Props) => {
  const { t, language } = useI18n();
  const note = resultNoteKey({ online, signedIn, paced: finish.paced, ms: finish.ms, bestMs: finish.bestMs });
  return (
    <section aria-label={t('results.title')} className="flex flex-col gap-6">
      <MascotCheer mood="happy" seed={wrong} />
      <div className="flex flex-wrap items-end gap-x-10 gap-y-2">
        <p data-testid="memory-score" className="text-4xl font-bold text-fuchsia-300">
          {t('board.seconds', { seconds: formatSeconds(finish.ms, language) })}
        </p>
        <p className="text-slate-300">{t('results.wrong', { count: wrong })}</p>
        <p className="text-slate-400">{t('results.flips', { count: flips })}</p>
      </div>
      <p data-testid="memory-note" className={note === 'results.record' ? 'font-semibold text-emerald-400' : 'text-sm text-slate-400'}>
        {t(note, { best: finish.bestMs === null ? '' : formatSeconds(finish.bestMs, language) })}
      </p>
      {fresh.map((id) => (
        <p key={id} data-testid="memory-new-back" className="font-semibold text-amber-300">
          {t('backs.new', { name: t(`backs.${id}.name`) })}
        </p>
      ))}
      <PairList pairs={finish.pairs} lang={lang} />
      <div className="flex flex-wrap gap-3">
        <Button type="button" onClick={onAgain}>
          {t('results.again')}
        </Button>
        <ChallengeButton challenge={challenge} />
        <HomeButton />
      </div>
      <ResultShare title={t('share.title')} result={finish.pairs.length > 0 ? t('share.result', { count: finish.pairs.length, time: t('board.seconds', { seconds: formatSeconds(finish.ms, language) }) }) : null} about={t('share.about')} challenge={t('share.challenge')} url={gameShareUrl('/memory-match')} />
    </section>
  );
};
