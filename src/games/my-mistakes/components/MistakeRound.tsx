import { Alert } from '../../../components/Alert';
import { Button } from '../../../components/Button';
import { EndGameButton } from '../../../components/EndGameButton';
import type { MyMistakesGame } from '../hooks/useMyMistakes';
import { useI18n } from '../hooks/useI18n';
import type { MistakeItem } from '../types/mistakes';
import { ChoiceQuestion } from './ChoiceQuestion';
import { FormsQuestion } from './FormsQuestion';
import { ListenQuestion } from './ListenQuestion';
import { OrderQuestion } from './OrderQuestion';
import { MistakeVerdict } from './MistakeVerdict';

type Props = { game: MyMistakesGame; item: MistakeItem };

/** A round: which question it is and where it came from, End game, the question itself, then the answer and Next. */
export const MistakeRound = ({ game, item }: Props) => {
  const { t } = useI18n();
  const { state } = game;
  const { reply } = state;
  const failed = state.phase === 'failed';
  // The round is on until its last answer is in; End game (and the question on leaving) only then.
  const on = !failed && !reply?.over;
  const right = reply?.right ?? state.answered.filter(({ correct }) => correct).length;
  return (
    <section aria-label={t('round.label')} className="mx-auto flex w-full max-w-xl flex-col gap-4">
      <div className="flex min-h-9 items-center justify-between gap-3">
        <p className="text-sm text-slate-300">
          <span className="font-semibold text-blue-300">{t('round.progress', { current: item.pos, total: state.total })}</span>
          {' · '}
          <span data-testid="mistakes-right" className="whitespace-nowrap">
            <span aria-hidden="true">✓ </span>
            {t('round.right', { count: right })}
          </span>
        </p>
        {on && (
          <div className="shrink-0">
            <EndGameButton {...game.end} text={t('end.text')} />
          </div>
        )}
      </div>
      <p className="text-sm text-slate-400">{t('round.from', { game: t(`game.${item.game}`) })}</p>
      {item.kind === 'choice' && <ChoiceQuestion game={game} item={item} />}
      {item.kind === 'order' && <OrderQuestion game={game} item={item} />}
      {item.kind === 'listen' && <ListenQuestion game={game} item={item} />}
      {item.kind === 'forms' && <FormsQuestion game={game} item={item} />}
      {state.checking && <output className="text-slate-400">{t('round.checking')}</output>}
      {failed && (
        <div className="flex flex-col items-start gap-3">
          <Alert>{t('round.failed')}</Alert>
          <Button onClick={game.start}>{t('round.newRound')}</Button>
        </div>
      )}
      {reply && <MistakeVerdict game={game} item={item} reply={reply} />}
    </section>
  );
};
