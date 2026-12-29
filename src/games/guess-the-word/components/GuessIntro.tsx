import { Button } from '../../../components/Button';
import { useResetTimes } from '../../../hooks/useResetTimes';
import { cardClass } from '../../../utils/cardClass';
import { useI18n } from '../hooks/useI18n';
import type { Mark } from '../types/guess';
import { markGuess } from '../utils/marks';
import { LetterTile } from './LetterTile';
import { NextWord } from './NextWord';

type Props = { fromFriend: boolean; signedIn: boolean; playedToday: boolean; onDaily: () => void; onPractice: () => void };

/** The example on the start screen: the hidden word PLANT and the try PLATE. */
const EXAMPLE = { word: 'plate', marks: markGuess('plate', 'plant') };
const LEGEND: readonly Mark[] = ['right', 'near', 'absent'];
const SAMPLE_LETTER: Readonly<Record<Mark, string>> = { right: 'p', near: 't', absent: 'e' };

/** The start screen: how it works with an example, what the colours mean, and the two ways to play. */
export const GuessIntro = ({ fromFriend, signedIn, playedToday, onDaily, onPractice }: Props) => {
  const { t } = useI18n();
  const { day } = useResetTimes();
  return (
    <section className="flex flex-col items-start gap-5">
      {fromFriend && (
        <p className={`${cardClass('note')} max-w-xl text-slate-200`} data-testid="guess-from-friend">
          {t('intro.fromFriend')}
        </p>
      )}
      <p className="max-w-xl text-slate-300">{t('intro.text')}</p>
      <div className={`${cardClass('note')} flex max-w-xl flex-col gap-3`}>
        <p className="text-sm text-slate-300">{t('intro.example')}</p>
        <div className="flex gap-1.5" data-testid="guess-example">
          {[...EXAMPLE.word].map((letter, i) => (
            <LetterTile key={letter} letter={letter} mark={EXAMPLE.marks[i] ?? null} small />
          ))}
        </div>
        <ul className="flex flex-col gap-2 text-sm text-slate-300">
          {LEGEND.map((mark) => (
            <li key={mark} className="flex items-center gap-2">
              <LetterTile letter={SAMPLE_LETTER[mark]} mark={mark} small />
              {t(`intro.${mark}`)}
            </li>
          ))}
        </ul>
      </div>
      <p className="max-w-xl text-sm text-slate-400">{t('intro.modes', { time: day })}</p>
      <p className="max-w-xl text-sm text-slate-400">{signedIn ? t('intro.counts') : t('intro.signIn')}</p>
      {/* Once today's word is played, practice comes first and the word of the day only shows its result again. */}
      {playedToday && <NextWord />}
      <div className="flex flex-wrap gap-3">
        {playedToday ? (
          <>
            <Button type="button" onClick={onPractice}>
              {t('intro.practice')}
            </Button>
            <Button type="button" variant="secondary" onClick={onDaily}>
              {t('intro.dailyDone')}
            </Button>
          </>
        ) : (
          <>
            <Button type="button" onClick={onDaily}>
              {t('intro.daily')}
            </Button>
            <Button type="button" variant="secondary" onClick={onPractice}>
              {t('intro.practice')}
            </Button>
          </>
        )}
      </div>
    </section>
  );
};
