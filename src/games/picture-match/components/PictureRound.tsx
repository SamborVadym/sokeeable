import { UkrainianHelp } from '../../../components/UkrainianHelp';
import { Alert } from '../../../components/Alert';
import { Button } from '../../../components/Button';
import type { ButtonVariant } from '../../../types/button';
import { cardClass } from '../../../utils/cardClass';
import { NextButton } from '../../../components/NextButton';
import { useI18n } from '../hooks/useI18n';
import type { NamedPicture, Picture } from '../types/picture';

type Props = {
  picture: Picture;
  step: number;
  total: number;
  stars: number;
  wrong: readonly string[];
  answer: NamedPicture | null;
  checking: boolean;
  failed: boolean;
  /** Words can be read aloud (the browser can speak and the sound is on). */
  canListen: boolean;
  onPick: (word: string) => void;
  onListen: (word: string) => void;
  onNext: () => void;
  onNewRound: () => void;
};

const variantOf = (option: string, wrong: readonly string[], answer: NamedPicture | null): ButtonVariant => {
  if (answer?.word === option) return 'success';
  return wrong.includes(option) ? 'danger-soft' : 'secondary';
};

export const PictureRound = ({ picture, step, total, stars, wrong, answer, checking, failed, canListen, onPick, onListen, onNext, onNewRound }: Props) => {
  const { t } = useI18n();
  const isLast = step + 1 >= total;
  return (
    <section className="mx-auto flex w-full max-w-md flex-col gap-5">
      <div className="flex items-center justify-between gap-3 text-sm font-semibold">
        <p className="uppercase tracking-wide text-slate-400">{t('round.progress', { current: step + 1, total })}</p>
        <p data-testid="picture-stars" className="text-amber-300">
          ⭐ {t('round.stars', { count: stars })}
        </p>
      </div>
      <div className={`${cardClass('panel')} flex flex-col items-center py-8`}>
        {/* Hidden from screen readers: they would read the emoji's name, which is the answer. */}
        <span aria-hidden="true" className="text-[7rem] leading-none select-none sm:text-[9rem]">
          {picture.emoji}
        </span>
        <span className="sr-only">{t('round.picture', { number: step + 1 })}</span>
      </div>
      <fieldset className="flex flex-col gap-3">
        <legend className="sr-only">{t('round.words')}</legend>
        {picture.options.map((option) => (
          <div key={option} className="flex gap-2">
            <Button
              lang="en"
              size="lg"
              fullWidth
              variant={variantOf(option, wrong, answer)}
              disabled={checking || wrong.includes(option) || (answer !== null && answer.word !== option)}
              aria-pressed={answer?.word === option}
              onClick={() => onPick(option)}
              data-focus-first
            >
              {answer?.word === option && <span aria-hidden="true">✓</span>}
              {wrong.includes(option) && <span aria-hidden="true">✗</span>}
              {option}
            </Button>
            {canListen && (
              <Button size="lg" variant="quiet" className="shrink-0 px-4" aria-label={t('round.listen', { word: option })} onClick={() => onListen(option)}>
                <span aria-hidden="true">🔊</span>
              </Button>
            )}
          </div>
        ))}
      </fieldset>
      <output aria-live="polite" className="min-h-6 text-center font-semibold">
        {checking && <span className="text-slate-400">{t('round.checking')}</span>}
        {!checking && answer === null && wrong.length > 0 && <span className="text-rose-300">{t('round.tryAgain')}</span>}
        {answer !== null && <span className="text-emerald-400">{answer.firstTry ? t('round.great') : t('round.good')}</span>}
      </output>
      {failed && (
        <div className="flex flex-col items-start gap-3">
          <Alert>{t('round.failed')}</Alert>
          <Button onClick={onNewRound}>{t('round.newRound')}</Button>
        </div>
      )}
      {answer !== null && (
        <div className={`${cardClass('note')} flex flex-col items-center gap-3 text-center`}>
          <p className="text-2xl font-bold text-slate-100">
            <span lang="en">{answer.word}</span>
          </p>
          <UkrainianHelp>
            <p className="text-slate-300">
              {t('round.inUkrainian')}{' '}
              <span lang="uk" className="font-semibold text-slate-100">
                {answer.uk}
              </span>
            </p>
          </UkrainianHelp>
          <NextButton onClick={onNext} size="lg">
            {isLast ? t('round.finish') : t('round.next')}
          </NextButton>
        </div>
      )}
    </section>
  );
};
