import { useI18n } from '../hooks/useI18n';
import type { SentenceBuilderApi } from '../hooks/useSentenceBuilder';
import type { Puzzle } from '../types/sentences';
import { sentenceText } from '../utils/builder';
import { UkrainianHelp } from '../../../components/UkrainianHelp';
import { Button } from '../../../components/Button';
import { Alert } from '../../../components/Alert';
import { NextButton } from '../../../components/NextButton';

type Props = { game: SentenceBuilderApi; puzzle: Puzzle };

const TILE = 'btn rounded-xl border px-3 py-2 text-lg font-semibold';

/** Tells the outcome of a finished sentence, or of a first wrong try. */
const Feedback = ({ game, puzzle }: Props) => {
  const { t } = useI18n();
  const { reveal, lastResult } = game;
  if (!reveal || !lastResult) {
    return game.tryAgain ? (
      <p role="alert" className="font-semibold text-amber-300">
        {t('board.tryAgain')}
      </p>
    ) : null;
  }
  const message = lastResult.firstTry ? t('board.correct') : t('board.correctSecond');
  return (
    <output className="flex flex-col gap-3 rounded-2xl border border-slate-700 bg-slate-800 p-4">
      <p className={reveal.correct ? 'font-semibold text-emerald-400' : 'font-semibold text-rose-400'}>{reveal.correct ? message : t('board.wrong')}</p>
      <p lang="en" data-testid="right-sentence" className="text-xl font-bold text-slate-100">
        {sentenceText(lastResult.answer, puzzle.ending)}
      </p>
      <UkrainianHelp>
        <p lang="uk" className="text-slate-300">
          {puzzle.translationUk}
        </p>
      </UkrainianHelp>
      <NextButton onClick={game.next} className="self-start">
        {game.isLast ? t('board.finish') : t('board.next')}
      </NextButton>
    </output>
  );
};


/** One sentence: the translation hint, the sentence being built, the words left, and the check. */
export const SentenceBoard = ({ game, puzzle }: Props) => {
  const { t } = useI18n();
  const locked = game.checking || game.reveal !== null;
  return (
    <section className="flex flex-col gap-5">
      <p className="text-sm text-slate-400">
        {t('board.progress', { current: game.step + 1, total: game.total })}
        {game.practice && ` · ${t('board.practice')}`}
      </p>
      <p data-testid="builder-streak" className="font-semibold text-amber-300">
        {t('streak.now', { count: game.streak })} · {t('streak.best', { count: game.best })}
      </p>
      <UkrainianHelp>
        <div className="flex flex-col items-start gap-2">
          <Button type="button" aria-expanded={game.translationOpen} onClick={game.toggleTranslation} variant="secondary" size="sm">
            {game.translationOpen ? t('board.hideTranslation') : t('board.showTranslation')}
          </Button>
          {game.translationOpen && (
            <p className="text-lg text-slate-300">
              <span className="sr-only">{t('board.translation')}: </span>
              <span lang="uk">{puzzle.translationUk}</span>
            </p>
          )}
        </div>
      </UkrainianHelp>
      <fieldset
        ref={game.answerRef}
        data-testid="answer"
        className="flex min-h-20 flex-wrap items-center gap-2 rounded-2xl border-2 border-dashed border-slate-600 bg-slate-900 p-3"
      >
        <legend className="sr-only">{t('board.answer')}</legend>
        {game.placed.length === 0 && <span className="text-slate-500">{t('board.answerEmpty')}</span>}
        {game.placed.map((tile, position) => (
          <button
            key={tile}
            type="button"
            lang="en"
            disabled={locked}
            draggable={!locked}
            onClick={() => game.remove(position)}
            onDragStart={() => game.dragStart(tile)}
            onDragOver={game.allowDrop}
            onDrop={() => game.dropAt(position)}
            className={`${TILE} border-sky-400 bg-sky-400/15 text-slate-100`}
          >
            {puzzle.tiles[tile]}
          </button>
        ))}
        {game.complete && (
          <span aria-hidden="true" className="text-2xl font-bold text-slate-400">
            {puzzle.ending}
          </span>
        )}
      </fieldset>
      <fieldset ref={game.poolRef} data-testid="pool" className="flex min-h-14 flex-wrap gap-2">
        <legend className="sr-only">{t('board.pool')}</legend>
        {game.pool.map((tile) => (
          <button
            key={tile}
            type="button"
            lang="en"
            disabled={locked}
            draggable={!locked}
            onClick={() => game.place(tile)}
            onDragStart={() => game.dragStart(tile)}
            data-focus-first
            className={`${TILE} border-slate-600 bg-slate-800 text-slate-100`}
          >
            {puzzle.tiles[tile]}
          </button>
        ))}
      </fieldset>
      {!game.reveal && (
        <div className="flex flex-wrap gap-3">
          <Button type="button" disabled={!game.complete || game.checking} onClick={game.check} data-focus-first>
            {t('board.check')}
          </Button>
          <Button type="button" disabled={game.placed.length === 0 || game.checking} onClick={game.clear} variant="secondary">
            {t('board.clear')}
          </Button>
        </div>
      )}
      {game.checking && <output className="text-slate-400">{t('board.checking')}</output>}
      {game.failed && (
        <Alert>
          {t('board.failed')}
        </Alert>
      )}
      <Feedback game={game} puzzle={puzzle} />
      <p className="hidden text-sm text-slate-500 sm:block">{t('board.keys')}</p>
    </section>
  );
};
