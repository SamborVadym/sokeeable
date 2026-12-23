import type { ReactNode } from 'react';
import { useGameLook } from '../hooks/useGameLook';
import { ACCENT_CLASSES } from '../utils/games';

type Props = {
  children: ReactNode;
  /** Only for where the title sits in the game's header (centred, a grid column), never for its look. */
  className?: string;
};

/**
 * A game's page title (its `h1`): the game's icon in its card colour and the name in that colour, the same size in every
 * game. The icon is hidden from screen readers, so the heading reads as the name alone.
 */
export const GameTitle = ({ children, className = '' }: Props) => {
  const look = useGameLook();
  const accent = look ? ACCENT_CLASSES[look.accent] : null;
  return (
    <h1 className={`flex items-center gap-3 text-2xl font-extrabold tracking-tight sm:text-3xl ${accent ? accent.label : 'text-slate-100'} ${className}`}>
      {look && accent && (
        <span
          aria-hidden="true"
          className={`flex size-9 shrink-0 items-center justify-center rounded-xl text-lg ring-1 sm:size-12 sm:rounded-2xl sm:text-2xl ${accent.badge}`}
        >
          {look.emoji}
        </span>
      )}
      <span>{children}</span>
    </h1>
  );
};
