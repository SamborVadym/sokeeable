import { Button } from '../../../components/Button';
import { cardClass } from '../../../utils/cardClass';
import { FORM_EXAMPLES, FORMS } from '../data/forms';
import { lessonNumber, lessonOf } from '../data/lessons';
import type { TenseGame } from '../hooks/useTenseDetective';
import { useI18n } from '../hooks/useI18n';
import { formNameKey, formulaKey, lessonKey, noteKey, tenseKey, tenseNameKey } from '../utils/keys';
import { Timeline } from './Timeline';

type Props = { game: TenseGame };

/**
 * A lesson before its round: what it compares, the question to ask yourself, and each tense with its timeline, rule,
 * how to build it (positive, negative, question, each with an example), signal words and examples; then Start practice. The mixed round only says how it works.
 */
export const LessonExplain = ({ game }: Props) => {
  const { t, explain, explainLanguage } = useI18n();
  const { lesson } = game.state;
  const loading = game.state.phase === 'loading';
  const buttons = (
    <div className="flex flex-wrap gap-3">
      <Button size="lg" disabled={loading} onClick={() => game.start(lesson)} data-focus-first>
        {loading ? t('intro.loading') : t('explain.start')}
      </Button>
      <Button size="lg" variant="secondary" disabled={loading} onClick={game.close}>
        {t('explain.allLessons')}
      </Button>
    </div>
  );
  if (lesson === 0) {
    return (
      <section aria-labelledby="tense-explain" className="flex max-w-2xl flex-col gap-5">
        <h2 id="tense-explain" className="text-2xl font-bold text-slate-100">
          {t('lesson.mixed.title')}
        </h2>
        <p className="text-slate-300">{t('lesson.mixed.intro')}</p>
        {buttons}
      </section>
    );
  }
  return (
    // data-wide: the rule cards side by side get the whole page frame (GameShell).
    <section aria-labelledby="tense-explain" data-wide className="flex flex-col gap-5">
      <div className="flex max-w-2xl flex-col gap-2">
        <p className="text-sm font-semibold text-red-300">{t('intro.lessonNumber', { number: lessonNumber(lesson) })}</p>
        <h2 id="tense-explain" lang={explainLanguage} className="text-2xl font-bold text-slate-100">
          {explain(lessonKey(lesson, 'title'))}
        </h2>
        <p lang={explainLanguage} className="text-slate-300">
          {explain(lessonKey(lesson, 'intro'))}
        </p>
        <p className={`${cardClass('note')} text-slate-200`}>
          <span className="font-semibold text-red-300">{t('explain.askYourself')}</span>{' '}
          <span lang={explainLanguage}>{explain(lessonKey(lesson, 'question'))}</span>
        </p>
      </div>
      <div className={`grid gap-4 ${lessonOf(lesson).tenses.length === 3 ? 'lg:grid-cols-3' : 'md:grid-cols-2'}`}>
        {lessonOf(lesson).tenses.map(({ tense, shape, signals, examples, noted }) => (
          <article key={tense} className={`${cardClass('panel')} flex flex-col gap-3`}>
            <h3 lang="en" className="text-xl font-bold text-slate-100">
              {t(tenseNameKey(tense))}
            </h3>
            <Timeline shape={shape} />
            <p lang={explainLanguage} className="text-slate-200">
              {explain(tenseKey(lesson, 'rule', tense))}
            </p>
            <div>
              <h4 className="text-sm font-semibold text-slate-300">{t('explain.formsLabel')}</h4>
              <dl className="mt-1 flex flex-col gap-2 text-sm">
                {FORMS.map((form) => (
                  <div key={form} className="rounded-lg border border-slate-700 bg-slate-900/40 px-3 py-2">
                    <dt className="font-semibold text-red-300">{t(formNameKey(form))}</dt>
                    {explain(formulaKey(tense, form))
                      .split(' · ')
                      .map((line) => (
                        <dd key={line} lang={explainLanguage} className="font-semibold text-slate-100">
                          {line}
                        </dd>
                      ))}
                    <dd lang="en" className="text-slate-300">
                      {FORM_EXAMPLES[tense][form]}
                    </dd>
                  </div>
                ))}
              </dl>
            </div>
            <p className="text-sm text-slate-300">
              <span className="font-semibold">{t('explain.signals')}</span> <span lang="en">{signals.join(', ')}</span>
            </p>
            <div>
              <h4 className="text-sm font-semibold text-slate-300">{t('explain.examples')}</h4>
              <ul lang="en" className="mt-1 flex list-disc flex-col gap-1 pl-5 text-slate-100">
                {examples.map((example) => (
                  <li key={example}>
                    {example}
                    {example === noted && (
                      <span lang={explainLanguage} className="text-slate-400">
                        {' ('}
                        {explain(noteKey(lesson, tense))}
                        {')'}
                      </span>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          </article>
        ))}
      </div>
      {buttons}
    </section>
  );
};
