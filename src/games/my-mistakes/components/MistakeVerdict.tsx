import { NextButton } from '../../../components/NextButton';
import { UkrainianHelp } from '../../../components/UkrainianHelp';
import type { MyMistakesGame } from '../hooks/useMyMistakes';
import { useI18n } from '../hooks/useI18n';
import type { MistakeItem, MistakeReply } from '../types/mistakes';
import { explanationOf } from '../utils/explain';
import { sentenceText } from '../utils/sentence';

type Props = { game: MyMistakesGame; item: MistakeItem; reply: MistakeReply };

/** After an answer: right or wrong (with a sign), the right answer, its explanation or translation, and Next. */
export const MistakeVerdict = ({ game, item, reply }: Props) => {
  const { t, language } = useI18n();
  const { reveal } = reply;
  const explanation = reveal.kind === 'choice' ? explanationOf(item, reveal, game.level, language) : null;
  return (
    <output className="flex flex-col gap-3 rounded-2xl border border-slate-700 bg-slate-800 p-4">
      <p data-testid="mistakes-verdict" className={reply.correct ? 'font-semibold text-emerald-400' : 'font-semibold text-rose-300'}>
        <span aria-hidden="true">{reply.correct ? '✓ ' : '✗ '}</span>
        {reply.correct ? t('round.correct') : t('round.wrong')}
      </p>
      {reveal.kind === 'choice' ? (
        <>
          {!reply.correct && (
            <p className="text-slate-300">
              <span className="font-semibold text-slate-100">{t('round.rightAnswer')} </span>
              <span lang="en">{reveal.answer}</span>
            </p>
          )}
          {explanation && (
            <p className="text-slate-300">
              <span className="font-semibold text-slate-100">{t('round.why')} </span>
              <span lang={explanation.lang}>{explanation.text}</span>
            </p>
          )}
          {reveal.example !== null && (
            <p className="text-slate-300">
              <span className="font-semibold text-slate-100">{t('round.example')} </span>
              <span lang="en">{reveal.example}</span>
            </p>
          )}
        </>
      ) : (
        <>
          <p lang="en" data-testid="mistakes-sentence" className="text-xl font-bold text-slate-100">
            {sentenceText(reveal.words, reveal.ending)}
          </p>
          <UkrainianHelp>
            <p lang="uk" className="text-slate-300">
              {reveal.translationUk}
            </p>
          </UkrainianHelp>
        </>
      )}
      <NextButton onClick={game.next} className="self-start">
        {reply.over ? t('round.finish') : t('round.next')}
      </NextButton>
    </output>
  );
};
