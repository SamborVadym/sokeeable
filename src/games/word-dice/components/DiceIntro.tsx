import { Button } from '../../../components/Button';
import { PlayWithClassButton } from '../../../components/class/PlayWithClassButton';
import { cardClass } from '../../../utils/cardClass';
import { useI18n } from '../hooks/useI18n';
import { POINT_ROWS } from '../utils/format';
import { ChallengeButton, type Challenge } from './ChallengeButton';

type Props = { signedIn: boolean; challenge: Challenge; onStart: () => void };

/** Four dice that spell the game's idea. */
const SAMPLE = ['W', 'O', 'R', 'D'];

/** The start screen: the rules, the points for each word length, and the buttons. */
export const DiceIntro = ({ signedIn, challenge, onStart }: Props) => {
  const { t } = useI18n();
  return (
    <section className="flex flex-col items-start gap-5">
      <div aria-hidden="true" className="flex gap-2">
        {SAMPLE.map((letter, index) => (
          <span
            key={letter}
            style={{ animationDelay: `${index * 90}ms` }}
            className="dice-roll dice-face flex size-12 items-center justify-center rounded-[24%] bg-linear-to-br from-slate-100 to-slate-300 text-2xl font-black text-slate-900 even:bg-teal-400 even:bg-none"
          >
            {letter}
          </span>
        ))}
      </div>
      <p className="max-w-xl text-slate-300">{t('intro.text')}</p>
      <p className="max-w-xl text-sm text-slate-400">{t('intro.rules')}</p>
      <div className="flex flex-col gap-2">
        <p className="text-sm font-semibold tracking-wide text-teal-300 uppercase">{t('intro.scoring')}</p>
        <ul className="flex flex-wrap gap-2">
          {POINT_ROWS.map(({ letters, points, orMore }) => (
            <li key={letters} className={`${cardClass('stat')} flex min-w-24 flex-col items-center px-3`}>
              <span className="text-xs text-slate-400">{orMore ? t('intro.lettersOrMore', { count: letters }) : t('intro.letters', { count: letters })}</span>
              <span className="text-lg font-bold text-teal-300">{t('board.points', { count: points })}</span>
            </li>
          ))}
        </ul>
      </div>
      <p className="max-w-xl text-sm text-slate-400">{signedIn ? t('intro.counts') : t('intro.signIn')}</p>
      <div className="flex flex-wrap gap-3">
        <Button type="button" onClick={onStart}>
          {t('intro.start')}
        </Button>
        <ChallengeButton challenge={challenge} />
        <PlayWithClassButton game="word-dice" />
      </div>
    </section>
  );
};
