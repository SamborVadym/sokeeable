import type { ReactNode } from 'react';
import { useFocusOnMount } from '../../hooks/useFocusOnMount';
import { useI18n } from '../../hooks/useI18n';
import { useLevelTest } from '../../hooks/useLevelTest';
import type { EnglishLevel } from '../../types/learner';
import type { LevelTestResult, ShownLevelQuestion } from '../../types/levelTest';
import { PER_LEVEL } from '../../utils/levelTest';
import { LEVELS } from '../../utils/learner';
import { Button } from '../Button';

type Props = {
  /** The level the person has now, to say when the suggestion is the same. */
  current: EnglishLevel;
  onAccept: (level: EnglishLevel) => void;
  onBack: () => void;
  /** Whether the intro's heading takes the focus: not in a dialog of its own, which places the focus itself as it opens. */
  focusIntro?: boolean;
};

const HEADING = 'text-lg font-extrabold text-slate-100 focus:outline-none';
const ROW = 'mt-5 flex flex-wrap gap-3';

/** A screen's heading, which takes the focus as the screen appears (the button that led here is gone). */
const Heading = ({ children, lang, focus = true }: { children: ReactNode; lang?: string; focus?: boolean }) => {
  const ref = useFocusOnMount<HTMLHeadingElement>();
  return (
    <h3 ref={focus ? ref : undefined} tabIndex={-1} lang={lang} className={HEADING}>
      {children}
    </h3>
  );
};

const Intro = ({ onStart, onBack, focus }: { onStart: () => void; onBack: () => void; focus: boolean }) => {
  const { t } = useI18n();
  return (
    <section>
      <Heading focus={focus}>{t('levelTest.introTitle')}</Heading>
      <p className="mt-2 text-slate-300">{t('levelTest.intro', { count: PER_LEVEL * LEVELS.length })}</p>
      <p className="mt-2 text-slate-300">{t('levelTest.introDontKnow')}</p>
      <div className={ROW}>
        <Button onClick={onStart} data-focus-first>
          {t('levelTest.start')}
        </Button>
        <Button variant="quiet" onClick={onBack}>
          {t('levelTest.back')}
        </Button>
      </div>
    </section>
  );
};

type QuestionProps = { shown: ShownLevelQuestion; step: number; total: number; onAnswer: (index: number | null) => void };

/** The sentence with its gap drawn as a line; screen readers hear the word for "gap" in the interface language. */
const Sentence = ({ text }: { text: string }) => {
  const { t, language } = useI18n();
  const [before = '', after = ''] = text.split('___');
  return (
    <>
      {before}
      <span aria-hidden="true" className="inline-block w-16 border-b-2 border-slate-400 align-baseline" />
      <span lang={language} className="sr-only">
        {t('levelTest.gap')}
      </span>
      {after}
    </>
  );
};

const Question = ({ shown, step, total, onAnswer }: QuestionProps) => {
  const { t } = useI18n();
  return (
    <section>
      <p className="text-sm text-slate-400">{t('levelTest.progress', { current: step + 1, total })}</p>
      <div aria-hidden="true" className="mt-2 h-1.5 overflow-hidden rounded-full bg-slate-700">
        <div className="h-full rounded-full bg-amber-400" style={{ width: `${(step / total) * 100}%` }} />
      </div>
      <div className="mt-4">
        <Heading lang="en">
          <Sentence text={shown.question.text} />
        </Heading>
      </div>
      <fieldset lang="en" className="mt-4 flex flex-col gap-2">
        <legend className="sr-only">{t('levelTest.options')}</legend>
        {shown.options.map((option, index) => (
          <Button key={option} variant="quiet" fullWidth onClick={() => onAnswer(index)}>
            {option}
          </Button>
        ))}
      </fieldset>
      <Button variant="link" fullWidth className="mt-2" onClick={() => onAnswer(null)}>
        {t('levelTest.dontKnow')}
      </Button>
    </section>
  );
};

type ResultProps = { result: LevelTestResult; current: EnglishLevel; onAccept: (level: EnglishLevel) => void; onBack: () => void };

const Result = ({ result, current, onAccept, onBack }: ResultProps) => {
  const { t } = useI18n();
  const level = t(`level.${result.level}`);
  const same = result.level === current;
  return (
    <section>
      <Heading>{t('levelTest.result', { level })}</Heading>
      <p className="mt-2 text-slate-300">{t('levelTest.score', { count: result.right, total: result.total })}</p>
      {result.stoppedEarly && <p className="mt-2 text-slate-300">{t('levelTest.stoppedEarly')}</p>}
      <p className="mt-2 text-sm text-slate-400">{same ? t('levelTest.same') : t('levelTest.note')}</p>
      <div className={ROW}>
        <Button onClick={() => onAccept(result.level)} data-focus-first>
          {same ? t('levelTest.keep') : t('levelTest.accept')}
        </Button>
        {!same && (
          <Button variant="quiet" onClick={onBack}>
            {t('levelTest.decline')}
          </Button>
        )}
      </div>
    </section>
  );
};

/**
 * The quick English level test (about 12 questions, easy first) that suggests a level. Used in the sign-up form and on
 * the profile; the person takes the suggestion or goes back and picks a level themselves.
 */
export const LevelTest = ({ current, onAccept, onBack, focusIntro = true }: Props) => {
  const test = useLevelTest();
  if (test.stage === 'intro') return <Intro onStart={test.start} onBack={onBack} focus={focusIntro} />;
  if (test.result) return <Result result={test.result} current={current} onAccept={onAccept} onBack={onBack} />;
  return test.current && (
    <Question key={test.current.question.id} shown={test.current} step={test.step} total={test.total} onAnswer={test.answer} />
  );
};
