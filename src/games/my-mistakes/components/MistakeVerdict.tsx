import { Button } from '../../../components/Button';
import { CheckedText } from '../../../components/CheckedText';
import { NextButton } from '../../../components/NextButton';
import { UkrainianHelp } from '../../../components/UkrainianHelp';
import type { MyMistakesGame } from '../hooks/useMyMistakes';
import { useI18n } from '../hooks/useI18n';
import type { MistakeItem, MistakeReply, MistakeReveal } from '../types/mistakes';
import { explanationOf } from '../utils/explain';
import { sentenceText } from '../utils/sentence';

type Props = { game: MyMistakesGame; item: MistakeItem; reply: MistakeReply };

const VERDICT = { r: 'round.correct', c: 'round.correctClue', w: 'round.wrong' } as const;

/** A listen's answer: the right text with the words that went wrong marked, what was typed, other spellings, a word's meaning. */
const ListenReveal = ({ reveal, typed, correct }: { reveal: Extract<MistakeReveal, { kind: 'listen' }>; typed: string; correct: boolean }) => {
  const { t } = useI18n();
  return (
    <>
      <p>
        <CheckedText text={reveal.text} typed={typed} correct={correct} />
      </p>
      {!correct && (
        <p className="text-slate-300">
          <span className="font-semibold text-slate-100">{t('round.youTyped')} </span>
          <span lang="en" className="break-words">
            {typed}
          </span>
        </p>
      )}
      {reveal.accept.length > 0 && (
        <p className="text-sm text-slate-400">
          {t('round.also')} <span lang="en">{reveal.accept.join(', ')}</span>
        </p>
      )}
      {reveal.meaning !== null && (
        <p className="text-slate-300">
          <span className="font-semibold text-slate-100">{t('round.meaning')} </span>
          <span lang="en">{reveal.meaning}</span>
        </p>
      )}
      {reveal.uk !== null && (
        <UkrainianHelp>
          <p className="text-slate-300">
            <span className="font-semibold text-slate-100">{t('round.inUkrainian')} </span>
            <span lang="uk">{reveal.uk}</span>
          </p>
        </UkrainianHelp>
      )}
    </>
  );
};

/** After an answer: right or wrong (with a sign), the right answer, its explanation or translation, and Next. */
export const MistakeVerdict = ({ game, item, reply }: Props) => {
  const { t, language } = useI18n();
  const { reveal } = reply;
  const explanation = reveal.kind === 'choice' ? explanationOf(item, reveal, game.level, language) : null;
  return (
    <output className="flex flex-col gap-3 rounded-2xl border border-slate-700 bg-slate-800 p-4">
      <p data-testid="mistakes-verdict" className={reply.correct ? 'font-semibold text-emerald-400' : 'font-semibold text-rose-300'}>
        <span aria-hidden="true">{reply.correct ? '✓ ' : '✗ '}</span>
        {t(VERDICT[reply.mark])}
      </p>
      {reveal.kind === 'listen' && <ListenReveal reveal={reveal} typed={game.state.typed} correct={reply.correct} />}
      {reveal.kind === 'choice' && (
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
          {reveal.phrase !== null && (
            <>
              <p className="text-slate-300">
                <span className="font-semibold text-slate-100">{t('round.phrase')} </span>
                <span lang="en">
                  <span className="font-semibold text-slate-100">{reveal.phrase.phrase}</span>: {reveal.phrase.meaning}
                </span>
              </p>
              <UkrainianHelp>
                <p className="text-slate-300">
                  <span className="font-semibold text-slate-100">{t('round.inUkrainian')} </span>
                  <span lang="uk">{reveal.phrase.uk}</span>
                </p>
              </UkrainianHelp>
            </>
          )}
          {reveal.example !== null && (
            <p className="text-slate-300">
              <span className="font-semibold text-slate-100">{t('round.example')} </span>
              <span lang="en">{reveal.example}</span>
            </p>
          )}
        </>
      )}
      {reveal.kind === 'order' && (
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
      <div className="flex flex-wrap gap-3">
        <NextButton onClick={game.next}>{reply.over ? t('round.finish') : t('round.next')}</NextButton>
        {reveal.kind === 'listen' && !game.noVoice && (
          <Button variant="secondary" onClick={() => game.listen(reveal.text)}>
            <span aria-hidden="true" className="mr-2">
              🔊
            </span>
            {t('round.listen')}
          </Button>
        )}
      </div>
    </output>
  );
};
