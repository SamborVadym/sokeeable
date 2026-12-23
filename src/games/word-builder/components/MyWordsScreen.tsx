import { useSavedWords } from '../hooks/useSavedWords';
import { useTranslationFirst } from '../hooks/useLearner';
import { useMissedDefinitions } from '../hooks/useMissedDefinitions';
import { definitionLine } from '../utils/missed';
import { useI18n } from '../hooks/useI18n';
import { useMyWordsTab } from '../hooks/useMyWordsTab';
import type { MyWordsTab } from '../hooks/useMyWordsTab';
import { CollectionView } from './CollectionView';
import { Button } from '../../../components/Button';
import { cardClass } from '../../../utils/cardClass';
import { useMyWordsReview } from '../hooks/useMyWordsReview';

const TABS: readonly MyWordsTab[] = ['saved', 'collection'];

type Props = { onBack: () => void; onReview?: () => void };

export const MyWordsScreen = ({ onBack, onReview }: Props) => {
  const { t } = useI18n();
  const { words, remove } = useSavedWords();
  const translations = useMissedDefinitions(words, useTranslationFirst());
  const { tabs, tab, setTab } = useMyWordsTab();
  const review = useMyWordsReview(words.length);
  return (
    <section className="flex w-full max-w-md flex-col gap-4 text-left">
      <h2 className="text-2xl font-semibold text-slate-100">{t('myWords.title')}</h2>
      {tabs && (
        <fieldset className="flex gap-2">
          <legend className="sr-only">{t('collection.tabs')}</legend>
          {TABS.map((name) => (
            <button
              key={name}
              type="button"
              aria-pressed={tab === name}
              onClick={() => setTab(name)}
              className={`rounded-full px-4 py-1 text-sm font-bold ${tab === name ? 'bg-amber-400 text-slate-900' : 'bg-slate-800 text-slate-300 hover:bg-slate-700'}`}
            >
              {t(`collection.tab.${name}`)}
            </button>
          ))}
        </fieldset>
      )}
      {tab === 'saved' && review.show && onReview && (
        <div className={`${cardClass('note')} flex flex-wrap items-center justify-between gap-3`}>
          <p className="text-slate-200">{review.due === null ? t('review.pitch') : t('review.due', { count: review.due })}</p>
          <Button type="button" size="sm" onClick={onReview}>
            {t('review.open')}
          </Button>
        </div>
      )}
      {tab === 'collection' && <CollectionView />}
      {tab !== 'collection' && words.length === 0 && <p className="text-slate-400">{t('myWords.empty')}</p>}
      {tab !== 'collection' && words.length > 0 && (
        <ul aria-label={t('myWords.list')} className="flex flex-col gap-2">
          {words.map((word) => (
            <li key={word} className="flex items-start justify-between gap-3 rounded-lg bg-slate-800/60 px-3 py-2">
              <span>
                <strong className="text-slate-100">{word}</strong>
                <span className="text-slate-400"> · {definitionLine(translations[word], t)}</span>
              </span>
              <Button
                type="button"
                onClick={() => remove(word)}
                aria-label={t('myWords.removeLabel', { word })}
                variant="secondary"
                size="sm"
                className="shrink-0"
              >
                {t('myWords.remove')}
              </Button>
            </li>
          ))}
        </ul>
      )}
      {tab === 'saved' && <p className="text-sm text-slate-400">{t('myWords.note')}</p>}
      <Button type="button" onClick={onBack} className="self-start">
        {t('settings.back')}
      </Button>
    </section>
  );
};
