import { QuestionView } from './components/QuestionView';
import { QuizIntro } from './components/QuizIntro';
import { QuizResults } from './components/QuizResults';
import { useGrammarQuiz } from './hooks/useGrammarQuiz';
import { useI18n } from './hooks/useI18n';
import { PlayFromAddress } from '../../components/PlayFromAddress';
import { EndGameButton } from '../../components/EndGameButton';
import { ruleText } from './utils/quiz';
import { useGameStart } from '../../hooks/useGameStart';
import { GameTitle } from '../../components/GameTitle';

/** English Grammar Quiz: 10 questions for the person's level, the rule after each one. */
export const GrammarQuiz = () => {
  const quiz = useGrammarQuiz();
  const { presented, summary } = quiz;
  const { t } = useI18n();
  useGameStart(quiz.phase !== 'playing');
  return (
    <div data-game="grammar-quiz" className="flex flex-col gap-6">
      <GameTitle>English Grammar Quiz</GameTitle>
      <PlayFromAddress onStart={quiz.start} />
      {quiz.phase !== 'playing' && <QuizIntro level={quiz.level} ownLevel={quiz.ownLevel} loading={quiz.phase === 'loading'} onStart={quiz.start} />}
      {presented && (
        <QuestionView
          presented={presented}
          step={quiz.step}
          total={quiz.total}
          picked={quiz.picked}
          checking={quiz.checking}
          failed={quiz.failed}
          streak={quiz.streak}
          best={quiz.best}
          rule={ruleText(presented.reveal, quiz.explainIn)}
          isLast={quiz.step === quiz.total - 1}
          onPick={quiz.pick}
          onNext={quiz.next}
        />
      )}
      {presented && !summary && (
        <div className="flex justify-center">
          <EndGameButton {...quiz.end} text={t('end.text')} />
        </div>
      )}
      {summary && (
        <QuizResults summary={summary} explainIn={quiz.explainIn} onNewQuestions={quiz.start} />
      )}
    </div>
  );
};
