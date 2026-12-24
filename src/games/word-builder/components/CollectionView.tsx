import { MascotLoading } from '../../../components/MascotLoading';
import { useCollectionView } from '../hooks/useCollectionView';
import { useI18n } from '../hooks/useI18n';
import { useSavedWords } from '../hooks/useSavedWords';
import type { CollectionSort, Rarity } from '../types/collection';
import { COLLECTION_LENGTHS } from '../utils/collection';
import { Button } from '../../../components/Button';
import { Alert } from '../../../components/Alert';
import { TextInput, Select } from '../../../components/Field';
import { cardClass } from '../../../utils/cardClass';

const SORTS: readonly CollectionSort[] = ['newest', 'rarest', 'az'];

const RARITY_CLASS: Record<Rarity, string> = {
  common: 'bg-slate-700 text-slate-200',
  uncommon: 'bg-emerald-500/20 text-emerald-300',
  rare: 'bg-sky-500/20 text-sky-300',
  epic: 'bg-fuchsia-500/20 text-fuchsia-300',
};

/** Every word the player has found: the collector level, a search, filters and each word's rarity. */
export const CollectionView = () => {
  const { t } = useI18n();
  const view = useCollectionView();
  const saved = useSavedWords();
  const { level } = view;

  return (
    <div className="flex flex-col gap-4">
      <div className={`${cardClass('note')} flex flex-col gap-2`} data-testid="collector-level">
        <p className="font-semibold text-amber-400">
          {t('collection.level', { level: level.level })} · {t('collection.count', { count: level.count })}
        </p>
        <progress
          aria-label={t('collection.progressLabel')}
          max={100}
          value={Math.round(level.progress * 100)}
          className="h-2 w-full overflow-hidden rounded-full accent-amber-400"
        />
        <p className="text-sm text-slate-400">
          {level.next === null ? t('collection.top') : t('collection.next', { count: level.next - level.count, level: level.level + 1 })}
        </p>
      </div>

      <div className="flex flex-wrap gap-3 text-sm text-slate-300">
        <label className="flex flex-1 items-center gap-2">
          {t('collection.search')}
          <TextInput
            tone="raised"
            type="search"
            value={view.filter.query}
            onChange={(event) => view.setQuery(event.target.value)}
          />
        </label>
        <label className="flex items-center gap-2">
          {t('collection.length')}
          <Select
            tone="raised"
            value={view.filter.length ?? ''}
            onChange={(event) => view.setLength(event.target.value === '' ? null : Number(event.target.value))}
          >
            <option value="">{t('collection.anyLength')}</option>
            {COLLECTION_LENGTHS.map((length, index) => (
              <option key={length} value={length}>
                {t(index === COLLECTION_LENGTHS.length - 1 ? 'collection.lettersOrMore' : 'collection.letters', { count: length })}
              </option>
            ))}
          </Select>
        </label>
        <label className="flex items-center gap-2">
          {t('collection.sort')}
          <Select tone="raised" value={view.filter.sort} onChange={(event) => view.setSort(event.target.value as CollectionSort)}>
            {SORTS.map((sort) => (
              <option key={sort} value={sort}>
                {t(`collection.sort.${sort}`)}
              </option>
            ))}
          </Select>
        </label>
      </div>

      {view.loading && <MascotLoading text={t('collection.loading')} />}
      {view.failed && (
        <Alert>
          {t('collection.failed')}
        </Alert>
      )}
      {!view.loading && !view.failed && view.total === 0 && <p className="text-slate-400">{t('collection.empty')}</p>}
      {view.total > 0 && view.words.length === 0 && <p className="text-slate-400">{t('collection.noMatch')}</p>}
      {view.words.length > 0 && (
        <ul aria-label={t('collection.list')} className="flex flex-col gap-2">
          {view.words.map((item) => {
            const rarity = view.rarity(item.players);
            return (
              <li key={item.word} className="flex items-center justify-between gap-3 rounded-lg bg-slate-800/60 px-3 py-2">
                <span className="flex flex-wrap items-center gap-2">
                  <strong className="text-slate-100">{item.word}</strong>
                  {item.translation && <span className="text-slate-400">· {item.translation}</span>}
                  <span className={`rounded-full px-2 text-xs font-bold ${RARITY_CLASS[rarity]}`}>{t(`collection.rarity.${rarity}`)}</span>
                  <span className="text-xs text-slate-400">{t('collection.times', { count: item.timesFound })}</span>
                </span>
                <Button
                  type="button"
                  aria-pressed={saved.isSaved(item.word)}
                  aria-label={t('collection.saveLabel', { word: item.word })}
                  onClick={() => saved.toggle(item.word)}
                  variant="secondary"
                  size="sm"
                  className="shrink-0"
                >
                  {saved.isSaved(item.word) ? t('collection.saved') : t('collection.save')}
                </Button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
};
