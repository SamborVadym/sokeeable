import type { LeagueTier } from '../../types/league';

type Shape = {
  /** The outline, filled with the league's colour. */
  body: string;
  /** Facets, stripes or a star drawn on top in a lighter line. */
  details: string;
  /** Fill and outline colours (Tailwind shades the light theme doesn't remap, so an icon looks the same in both themes). */
  fill: string;
  stroke: string;
};

const SHIELD = 'M16 2 28 6v9c0 8-6 13-12 15C10 28 4 23 4 15V6Z';

/**
 * Each league has its own shape as well as its own colour, so the ten read apart at a glance (Duolingo's idea, our own
 * drawings): three shields that gain a stripe and a star, then gems that get rarer (hexagon, pentagon, emerald cut,
 * crystal, pearl, shard) up to a brilliant-cut diamond.
 */
const SHAPES: Readonly<Record<LeagueTier, Shape>> = {
  0: { body: SHIELD, details: 'M16 6v20', fill: 'fill-amber-800', stroke: 'stroke-amber-950' },
  1: { body: SHIELD, details: 'M9 12l7 5 7-5M9 17l7 5 7-5', fill: 'fill-zinc-300', stroke: 'stroke-zinc-500' },
  2: { body: SHIELD, details: 'M16 8l2.4 4.9 5.4.8-3.9 3.8.9 5.4-4.8-2.6-4.8 2.6.9-5.4-3.9-3.8 5.4-.8Z', fill: 'fill-yellow-400', stroke: 'stroke-yellow-700' },
  3: { body: 'M16 2 28 9v14l-12 7-12-7V9Z', details: 'M16 2v28M4 9l24 14M28 9 4 23', fill: 'fill-sky-500', stroke: 'stroke-sky-800' },
  4: { body: 'M16 3 29 13l-5 16H8L3 13Z', details: 'M3 13h26M16 3l-5 10 5 16 5-16Z', fill: 'fill-rose-500', stroke: 'stroke-rose-800' },
  5: { body: 'M10 3h12l6 6v14l-6 6H10l-6-6V9Z', details: 'M12 8h8l3 3v10l-3 3h-8l-3-3V11Z', fill: 'fill-emerald-500', stroke: 'stroke-emerald-800' },
  6: { body: 'M12 1l7 7v15l-7 7-7-7V8ZM24 11l4 4v9l-4 4-4-4v-9Z', details: 'M5 8h14M12 1v29M20 15h8M24 11v17', fill: 'fill-violet-500', stroke: 'stroke-violet-800' },
  7: { body: 'M16 3a12 12 0 1 1 0 24 12 12 0 0 1 0-24Z', details: 'M10 11a7 7 0 0 1 5-4M9 29h14', fill: 'fill-pink-100', stroke: 'stroke-pink-400' },
  8: { body: 'M13 2l9 4 6 10-7 14-12-3-5-12Z', details: 'M13 2l3 13-12 0M16 15l5 15M16 15l12 1', fill: 'fill-zinc-900', stroke: 'stroke-purple-300' },
  9: { body: 'M4 12l6-8h12l6 8-12 17Z', details: 'M4 12h24M10 4l3 8 3-8 3 8 3-8M13 12l3 17 3-17', fill: 'fill-cyan-300', stroke: 'stroke-cyan-700' },
};

type Props = {
  tier: LeagueTier;
  /** Size and spacing classes, e.g. `size-5`. */
  className?: string;
  /** A league not reached yet: grey, as on Duolingo's ladder. */
  locked?: boolean;
};

/** A league's own icon. Decorative: the league's name is always next to it, in text or for screen readers. */
export const LeagueIcon = ({ tier, className = 'size-5', locked = false }: Props) => {
  const shape = SHAPES[tier];
  const colours = locked ? 'fill-slate-700 stroke-slate-500' : `${shape.fill} ${shape.stroke}`;
  return (
    <svg viewBox="0 0 32 32" aria-hidden="true" data-tier={tier} className={`shrink-0 ${className}`}>
      <path d={shape.body} className={colours} strokeWidth={1.5} strokeLinejoin="round" />
      <path d={shape.details} className={locked ? 'stroke-slate-500' : 'stroke-white/60'} fill="none" strokeWidth={1.2} strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
};
