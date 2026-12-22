import { Link } from 'react-router';
import type { GameEntry } from '../data/games';
import { useI18n } from '../hooks/useI18n';
import { usePinnedGame } from '../hooks/usePinnedGames';
import { ACCENT_CLASSES } from '../utils/games';

type Props = { game: GameEntry };

export const GameCard = ({ game }: Props) => {
  const { t } = useI18n();
  const { isPinned, toggle } = usePinnedGame(game.id);
  const accent = ACCENT_CLASSES[game.accent];
  const title = t(`game.${game.id}.title`);
  const pinLabel = t(isPinned ? 'game.unpin' : 'game.pin', { title });
  return (
    // The pin is a button of its own beside the link (a button can't sit inside a link); the card lifts as one.
    <div className="card-link relative h-full rounded-3xl">
      <Link
        to={game.path}
        // Start loading the game as soon as the card is hovered or focused, so it opens faster (the import is cached).
        onPointerEnter={() => void game.load()}
        onFocus={() => void game.load()}
        className="card-main flex h-full flex-col gap-4 rounded-3xl border border-slate-700 bg-slate-800 p-6"
      >
        <span
          aria-hidden="true"
          className={`flex size-14 items-center justify-center rounded-2xl text-3xl ring-1 ${accent.badge}`}
        >
          {game.emoji}
        </span>
        <span className="flex flex-col gap-2">
          <span className="text-xl font-bold text-slate-100">{title}</span>
          <span className="text-slate-300">{t(`game.${game.id}.description`)}</span>
        </span>
        <span className={`mt-auto pt-2 font-bold ${accent.label}`}>
          {t('game.play')} <span aria-hidden="true">→</span>
        </span>
      </Link>
      <button
        type="button"
        onClick={toggle}
        aria-pressed={isPinned}
        aria-label={pinLabel}
        title={pinLabel}
        className={`btn btn-icon absolute top-6 right-6 size-11 text-xl ${isPinned ? 'bg-amber-400/15 ring-1 ring-amber-400/40' : 'opacity-60 grayscale hover:opacity-100 hover:grayscale-0 focus-visible:opacity-100 focus-visible:grayscale-0'}`}
      >
        <span aria-hidden="true">📌</span>
      </button>
    </div>
  );
};
