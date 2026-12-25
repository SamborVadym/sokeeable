import { Button } from '../../../components/Button';
import { NextButton } from '../../../components/NextButton';
import { UkrainianHelp } from '../../../components/UkrainianHelp';
import { cardClass } from '../../../utils/cardClass';
import type { ListenGame } from '../hooks/useListenAndType';
import { useI18n } from '../hooks/useI18n';
import type { ListenReply } from '../types/listen';
import { CheckedText } from '../../../components/CheckedText';

type Props = { game: ListenGame; reply: ListenReply; typed: string };

/** After an answer: the right text with the words that went wrong marked, what was typed, a word's meaning, and Next. */
export const ListenAnswer = ({ game, reply, typed }: Props) => {
  const { t } = useI18n();
  const isLast = reply.over;
  return (
    <div className={`${cardClass('note')} flex flex-col gap-2`}>
      <p className="text-sm text-slate-400">{t('round.answer')}</p>
      <p>
        <CheckedText text={reply.text} typed={typed} correct={reply.correct} />
      </p>
      {!reply.correct && (
        <p className="text-sm text-slate-300">
          {t('round.youTyped')}{' '}
          <span lang="en" className="break-words text-slate-100">
            {typed}
          </span>
        </p>
      )}
      {reply.accept.length > 0 && (
        <p className="text-sm text-slate-400">
          {t('round.also')} <span lang="en">{reply.accept.join(', ')}</span>
        </p>
      )}
      {reply.meaning !== null && (
        <p className="text-sm text-slate-300">
          {t('round.meaning')} <span lang="en">{reply.meaning}</span>
        </p>
      )}
      {reply.uk !== null && (
        <UkrainianHelp>
          <p className="text-sm text-slate-300">
            {t('round.inUkrainian')} <span lang="uk">{reply.uk}</span>
          </p>
        </UkrainianHelp>
      )}
      <div className="mt-1 flex flex-wrap gap-2">
        <NextButton size="md" onClick={game.next}>
          {isLast ? t('round.finish') : t(`round.next.${game.state.kind}`)}
        </NextButton>
        {!game.noVoice && (
          <Button size="md" variant="secondary" onClick={() => game.listen(reply.text)}>
            <span aria-hidden="true" className="mr-2">
              🔊
            </span>
            {t('round.listen')}
          </Button>
        )}
      </div>
    </div>
  );
};
