import { TRY_ROUND } from '../../data/tryRound';
import { useI18n } from '../../hooks/useI18n';
import { cardClass } from '../../utils/cardClass';
import { usedTiles } from '../../utils/tryRound';
import { ButtonLink } from '../Button';

const USED = usedTiles(TRY_ROUND.big, TRY_ROUND.word);
const TILE = 'flex aspect-square max-w-11 flex-1 items-center justify-center rounded-xl text-lg font-extrabold';

/**
 * For visitors, beside the welcome text: a Word Builder round playing by itself (a word is spelled from the big word's
 * tiles and joins the words found), so the page shows what Sokeeable is before anything is read. It only moves when
 * motion is allowed; with less motion it shows the finished picture. The button starts a real round.
 */
export const TryWordBuilder = () => {
  const { t } = useI18n();
  return (
    <section aria-labelledby="try-title" className={`${cardClass('hero')} flex flex-col gap-4`}>
      <div className="flex items-center gap-3">
        <span aria-hidden="true" className="flex size-10 items-center justify-center rounded-xl bg-amber-400/15 text-xl ring-1 ring-amber-400/30">
          🧩
        </span>
        <div className="flex flex-col">
          <h2 id="try-title" className="font-extrabold text-slate-100">
            {t('try.title')}
          </h2>
          <p className="text-sm text-slate-400">{t('try.subtitle')}</p>
        </div>
      </div>
      <p className="text-slate-300">
        {t('try.task')}{' '}
        <strong lang="en" className="text-slate-100">
          {TRY_ROUND.big}
        </strong>
      </p>
      <p className="sr-only">
        {t('try.letters', { letters: TRY_ROUND.big.split('').join(' ') })}. {t('try.word', { word: TRY_ROUND.word })}.
      </p>
      <div aria-hidden="true" className="flex justify-center gap-1.5">
        {TRY_ROUND.big.split('').map((letter, i) => (
          <span
            // The tiles never move, so their place is their key.
            // oxlint-disable-next-line react/no-array-index-key
            key={i}
            className={`${TILE} ${USED[i] ? 'bg-slate-900 text-slate-400 ring-1 ring-slate-700' : 'bg-slate-700 text-slate-100 shadow-[0_3px_0_rgb(0_0_0/0.35)]'}`}
          >
            {letter}
          </span>
        ))}
      </div>
      <div aria-hidden="true" className="flex justify-center gap-1.5">
        {TRY_ROUND.word.split('').map((letter, i) => (
          <span
            // oxlint-disable-next-line react/no-array-index-key
            key={i}
            className={`try-letter ${TILE} bg-amber-400 text-slate-900`}
            style={{ animationDelay: `${i * 0.35}s` }}
          >
            {letter}
          </span>
        ))}
      </div>
      <div className="flex flex-col gap-2">
        <p className="text-sm font-bold text-slate-400">{t('try.found', { count: TRY_ROUND.found.length + 1 })}</p>
        <ul lang="en" className="flex flex-wrap gap-1.5">
          {TRY_ROUND.found.map((word) => (
            <li key={word} className="rounded-full bg-slate-900 px-3 py-1 text-sm font-bold tracking-wide text-slate-300 ring-1 ring-slate-700">
              {word}
            </li>
          ))}
          <li className="try-found rounded-full bg-amber-400/15 px-3 py-1 text-sm font-bold tracking-wide text-amber-300 ring-1 ring-amber-400">
            {TRY_ROUND.word} <span aria-hidden="true">✓</span>
          </li>
        </ul>
      </div>
      <ButtonLink to="/word-builder?play=round" size="md" fullWidth>
        {t('try.play')} <span aria-hidden="true">→</span>
      </ButtonLink>
    </section>
  );
};
