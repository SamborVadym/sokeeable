import { Button } from '../../../components/Button';
import { cardClass } from '../../../utils/cardClass';
import { LESSON_IDS, lessonNumber } from '../data/lessons';
import type { TenseGame } from '../hooks/useTenseDetective';
import { useI18n } from '../hooks/useI18n';
import { lessonKey } from '../utils/keys';

type Props = { game: TenseGame };

/** The start screen: what the game is, the seven lessons and the mixed round; each opens its explanation. */
export const LessonList = ({ game }: Props) => {
  const { t, explain, explainLanguage } = useI18n();
  return (
    <section className="flex flex-col gap-5">
      <p className="max-w-2xl text-slate-300">{t('intro.text')}</p>
      <p className="max-w-2xl text-sm text-slate-400">{game.signedIn ? t('intro.counts') : t('intro.signIn')}</p>
      <h2 className="text-xl font-bold text-slate-100">{t('intro.lessons')}</h2>
      <ol className="grid gap-3 sm:grid-cols-2">
        {LESSON_IDS.map((id) => (
          <li key={id} className={`${cardClass('soft')} flex flex-col items-start gap-2`}>
            <p className="text-sm font-semibold text-red-300">{t('intro.lessonNumber', { number: lessonNumber(id) })}</p>
            <h3 id={`tense-lesson-${id}`} lang={explainLanguage} className="font-bold text-slate-100">
              {explain(lessonKey(id, 'title'))}
            </h3>
            <p lang={explainLanguage} className="flex-1 text-sm text-slate-400">
              {explain(lessonKey(id, 'short'))}
            </p>
            <Button variant="secondary" size="sm" aria-describedby={`tense-lesson-${id}`} onClick={() => game.open(id)} data-focus-first={id === LESSON_IDS[0] ? true : undefined}>
              {t('intro.open')}
            </Button>
          </li>
        ))}
      </ol>
      <div className={`${cardClass('soft')} flex flex-col items-start gap-2`}>
        <h3 id="tense-lesson-mixed" className="font-bold text-slate-100">
          {t('intro.mixed')}
        </h3>
        <p className="text-sm text-slate-400">{t('intro.mixedText')}</p>
        <Button variant="secondary" size="sm" aria-describedby="tense-lesson-mixed" onClick={() => game.open(0)}>
          {t('intro.open')}
        </Button>
      </div>
    </section>
  );
};
