import type { ComponentProps } from 'react';
import type { Card } from '../types/swipe';

/** `hidden`: a card behind the top one, or one flying off; screen readers skip it. */
type Props = { card: Card; className?: string; hidden?: boolean; label?: string } & Pick<
  ComponentProps<'div'>,
  'style' | 'onPointerDown' | 'onPointerMove' | 'onPointerUp' | 'onPointerCancel'
>;

/** One card: the English word, and under it the definition to judge. */
export const WordCard = ({ card, className = '', hidden = false, label, ...rest }: Props) => (
  <div
    role={hidden ? undefined : 'group'}
    aria-label={label}
    aria-hidden={hidden || undefined}
    lang="en"
    className={`flex flex-col items-center justify-center gap-4 rounded-3xl bg-slate-100 p-6 text-center text-slate-900 shadow-xl ${className}`}
    {...rest}
  >
    <p className="text-4xl font-black tracking-tight break-words sm:text-5xl">{card.word}</p>
    <p className="max-w-sm text-lg leading-snug text-slate-700 sm:text-xl">{card.definition}</p>
  </div>
);
