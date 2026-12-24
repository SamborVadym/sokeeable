import type { Accent } from '../types/game';

/**
 * Full class names (Tailwind only sees complete strings) for a game's colour: the badge and the "Play" label of its
 * card, the title on its page, and `stage`, which sets `--game-accent` for the glow that tints the game's page (stronger on its start
 * screen; `.game-stage` in `src/index.css`). The light theme maps these shades to darker ones there, so the text passes
 * AA in both themes. Buttons and the focus ring stay amber in every game: the colour is an accent, not a new palette.
 */
export const ACCENT_CLASSES: Readonly<Record<Accent, { badge: string; label: string; stage: string }>> = {
  amber: { badge: 'bg-amber-400/15 text-amber-300 ring-amber-400/30', label: 'text-amber-300', stage: '[--game-accent:var(--color-amber-400)]' },
  violet: { badge: 'bg-violet-400/15 text-violet-300 ring-violet-400/30', label: 'text-violet-300', stage: '[--game-accent:var(--color-violet-400)]' },
  emerald: { badge: 'bg-emerald-400/15 text-emerald-400 ring-emerald-400/30', label: 'text-emerald-400', stage: '[--game-accent:var(--color-emerald-400)]' },
  sky: { badge: 'bg-sky-400/15 text-sky-300 ring-sky-400/30', label: 'text-sky-300', stage: '[--game-accent:var(--color-sky-400)]' },
  fuchsia: { badge: 'bg-fuchsia-400/15 text-fuchsia-300 ring-fuchsia-400/30', label: 'text-fuchsia-300', stage: '[--game-accent:var(--color-fuchsia-400)]' },
  lime: { badge: 'bg-lime-400/15 text-lime-300 ring-lime-400/30', label: 'text-lime-300', stage: '[--game-accent:var(--color-lime-400)]' },
  teal: { badge: 'bg-teal-400/15 text-teal-300 ring-teal-400/30', label: 'text-teal-300', stage: '[--game-accent:var(--color-teal-400)]' },
  orange: { badge: 'bg-orange-400/15 text-orange-300 ring-orange-400/30', label: 'text-orange-300', stage: '[--game-accent:var(--color-orange-400)]' },
  rose: { badge: 'bg-rose-400/15 text-rose-300 ring-rose-400/30', label: 'text-rose-300', stage: '[--game-accent:var(--color-rose-400)]' },
  cyan: { badge: 'bg-cyan-400/15 text-cyan-300 ring-cyan-400/30', label: 'text-cyan-300', stage: '[--game-accent:var(--color-cyan-400)]' },
  indigo: { badge: 'bg-indigo-400/15 text-indigo-300 ring-indigo-400/30', label: 'text-indigo-300', stage: '[--game-accent:var(--color-indigo-400)]' },
  blue: { badge: 'bg-blue-400/15 text-blue-300 ring-blue-400/30', label: 'text-blue-300', stage: '[--game-accent:var(--color-blue-400)]' },
};
