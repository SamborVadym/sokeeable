import { Button } from '../../../components/Button';
import { UkrainianHelp } from '../../../components/UkrainianHelp';
import type { MyMistakesGame } from '../hooks/useMyMistakes';
import { useI18n } from '../hooks/useI18n';
import type { MistakeItem } from '../types/mistakes';
import { poolTiles } from '../utils/sentence';

type Props = { game: MyMistakesGame; item: Extract<MistakeItem, { kind: 'order' }> };

const TILE = 'btn rounded-xl border px-3 py-2 text-lg font-semibold';

/**
 * A Sentence Builder sentence: the translation hint, the sentence being built (tap a word to take it back), the words
 * left (tap to add), Check and Clear. Tapping works with a keyboard too, so there is nothing to drag.
 */
export const OrderQuestion = ({ game, item }: Props) => {
  const { t } = useI18n();
  const { placed, reply, checking } = game.state;
  const locked = checking || reply !== null;
  const complete = placed.length === item.tiles.length;
  return (
    <div className="flex flex-col gap-4">
      <h2 className="sr-only">{t('round.answer')}</h2>
      <UkrainianHelp>
        <div className="flex flex-col items-start gap-2">
          <Button type="button" aria-expanded={game.translationOpen} onClick={game.toggleTranslation} variant="secondary" size="sm">
            {game.translationOpen ? t('round.hideTranslation') : t('round.showTranslation')}
          </Button>
          {game.translationOpen && (
            <p className="text-lg text-slate-300">
              <span className="sr-only">{t('round.translation')}: </span>
              <span lang="uk">{item.translationUk}</span>
            </p>
          )}
        </div>
      </UkrainianHelp>
      <fieldset data-testid="mistakes-answer" className="flex min-h-20 flex-wrap items-center gap-2 rounded-2xl border-2 border-dashed border-slate-600 bg-slate-900 p-3">
        <legend className="sr-only">{t('round.answer')}</legend>
        {placed.length === 0 && <span className="text-slate-500">{t('round.answerEmpty')}</span>}
        {placed.map((tile, position) => (
          <button
            key={tile}
            type="button"
            lang="en"
            disabled={locked}
            onClick={() => game.remove(position)}
            className={`${TILE} border-blue-400 bg-blue-400/15 text-slate-100`}
          >
            {item.tiles[tile]}
          </button>
        ))}
        {complete && (
          <span aria-hidden="true" className="text-2xl font-bold text-slate-400">
            {item.ending}
          </span>
        )}
      </fieldset>
      <fieldset data-testid="mistakes-pool" className="flex min-h-14 flex-wrap gap-2">
        <legend className="sr-only">{t('round.pool')}</legend>
        {poolTiles(item.tiles, placed).map((tile) => (
          <button
            key={tile}
            type="button"
            lang="en"
            disabled={locked}
            onClick={() => game.place(tile)}
            data-focus-first
            className={`${TILE} border-slate-600 bg-slate-800 text-slate-100`}
          >
            {item.tiles[tile]}
          </button>
        ))}
      </fieldset>
      {!reply && (
        <div className="flex flex-wrap gap-3">
          <Button type="button" disabled={!complete || checking} onClick={game.check} data-focus-first>
            {t('round.check')}
          </Button>
          <Button type="button" disabled={placed.length === 0 || checking} onClick={game.clear} variant="secondary">
            {t('round.clear')}
          </Button>
        </div>
      )}
    </div>
  );
};
