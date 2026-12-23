import { Link } from 'react-router';
import type { GameEntry } from '../data/games';
import { useI18n } from '../hooks/useI18n';
import { usePinnedGame } from '../hooks/usePinnedGames';
import { ACCENT_CLASSES } from '../utils/games';

type Props = {
  game: GameEntry;
  /** Below 640px a short row (icon, name, one line, pin) instead of a tile: the Games page, so the list stays short on a phone. */
  rowOnPhone?: boolean;
};

/** A game's card: its icon, name and one short line, opening the game; the 📌 beside it pins the game. */
export const GameCard = ({ game, rowOnPhone = false }: Props) => {
  const { t } = useI18n();
  const { isPinned, toggle } = usePinnedGame(game.id);
  const accent = ACCENT_CLASSES[game.accent];
  const title = t(`game.${game.id}.title`);
  const pinLabel = t(isPinned ? 'game.unpin' : 'game.pin', { title });
  const row = rowOnPhone ? 'max-sm:flex-row max-sm:items-center max-sm:gap-3 max-sm:py-3 max-sm:pr-14' : '';
  return (
    // The pin is a button of its own beside the link (a button can't sit inside a link); the card lifts as one.
    <div className="card-link relative h-full rounded-3xl">
      <Link
        to={game.path}
        // Start loading the game as soon as the card is hovered or focused, so it opens faster (the import is cached).
        onPointerEnter={() => void game.load()}
        onFocus={() => void game.load()}
        className={`card-main flex h-full flex-col gap-3 rounded-3xl border border-slate-700 bg-slate-800 p-4 ${row}`}
      >
        <span
          aria-hidden="true"
          className={`flex size-11 shrink-0 items-center justify-center rounded-2xl text-2xl ring-1 ${accent.badge}`}
        >
          {game.emoji}
        </span>
        <span className={`flex min-w-0 flex-col gap-1 pr-8 ${rowOnPhone ? 'max-sm:gap-0.5 max-sm:pr-0' : ''}`}>
          <span className="font-bold text-slate-100">{title}</span>
          <span className="text-sm text-slate-300">{t(`game.${game.id}.description`)}</span>
        </span>
        <span className={`mt-auto text-sm font-bold ${accent.label} ${rowOnPhone ? 'max-sm:hidden' : ''}`}>
          {t('game.play')} <span aria-hidden="true">→</span>
        </span>
      </Link>
      <button
        type="button"
        onClick={toggle}
        aria-pressed={isPinned}
        aria-label={pinLabel}
        title={pinLabel}
        className={`btn btn-icon absolute top-3 right-3 size-9 text-base ${rowOnPhone ? 'max-sm:top-1/2 max-sm:-translate-y-1/2' : ''} ${isPinned ? 'bg-amber-400/15 ring-1 ring-amber-400/40' : 'opacity-60 grayscale hover:opacity-100 hover:grayscale-0 focus-visible:opacity-100 focus-visible:grayscale-0'}`}
      >
        <span aria-hidden="true">📌</span>
      </button>
    </div>
  );
};
