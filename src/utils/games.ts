import type { Accent } from '../types/game';

/**
 * Full class names (Tailwind only sees complete strings) for a game's colour: the badge and the "Play" label of its
 * card and the title on its page. The glow that tints the game's page in the same colour is in `src/index.css`
 * (`.game-stage`, one `--game-accent` rule per accent: add one there with a new accent; amber is the default every page has). The light theme maps these shades to darker ones there, so the text passes
 * AA in both themes. Buttons and the focus ring stay amber in every game: the colour is an accent, not a new palette.
 */
export const ACCENT_CLASSES: Readonly<Record<Accent, { badge: string; label: string }>> = {
  amber: { badge: 'bg-amber-400/15 text-amber-300 ring-amber-400/30', label: 'text-amber-300' },
  violet: { badge: 'bg-violet-400/15 text-violet-300 ring-violet-400/30', label: 'text-violet-300' },
  emerald: { badge: 'bg-emerald-400/15 text-emerald-400 ring-emerald-400/30', label: 'text-emerald-400' },
  sky: { badge: 'bg-sky-400/15 text-sky-300 ring-sky-400/30', label: 'text-sky-300' },
  fuchsia: { badge: 'bg-fuchsia-400/15 text-fuchsia-300 ring-fuchsia-400/30', label: 'text-fuchsia-300' },
  lime: { badge: 'bg-lime-400/15 text-lime-300 ring-lime-400/30', label: 'text-lime-300' },
  teal: { badge: 'bg-teal-400/15 text-teal-300 ring-teal-400/30', label: 'text-teal-300' },
  orange: { badge: 'bg-orange-400/15 text-orange-300 ring-orange-400/30', label: 'text-orange-300' },
  rose: { badge: 'bg-rose-400/15 text-rose-300 ring-rose-400/30', label: 'text-rose-300' },
  cyan: { badge: 'bg-cyan-400/15 text-cyan-300 ring-cyan-400/30', label: 'text-cyan-300' },
  indigo: { badge: 'bg-indigo-400/15 text-indigo-300 ring-indigo-400/30', label: 'text-indigo-300' },
  blue: { badge: 'bg-blue-400/15 text-blue-300 ring-blue-400/30', label: 'text-blue-300' },
  pink: { badge: 'bg-pink-400/15 text-pink-300 ring-pink-400/30', label: 'text-pink-300' },
  green: { badge: 'bg-green-400/15 text-green-300 ring-green-400/30', label: 'text-green-300' },
  red: { badge: 'bg-red-400/15 text-red-300 ring-red-400/30', label: 'text-red-300' },
  yellow: { badge: 'bg-yellow-400/15 text-yellow-300 ring-yellow-400/30', label: 'text-yellow-300' },
  purple: { badge: 'bg-purple-400/15 text-purple-300 ring-purple-400/30', label: 'text-purple-300' },
};
