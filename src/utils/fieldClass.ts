import type { FieldKind, FieldStyle, FieldTone } from '../types/field';

const TONES: Record<FieldTone, string> = {
  inset: 'bg-slate-900',
  raised: 'bg-slate-800 ring-1 ring-slate-700',
};

/** The class list of every text field, select and text area: one height (a text area grows instead), one radius, one focus ring. */
export const fieldClass = ({ tone = 'inset', className = '' }: FieldStyle = {}, kind: FieldKind = 'input') =>
  [
    kind === 'textarea' ? 'min-h-32 resize-y py-2.5 leading-relaxed' : 'h-11',
    'rounded-xl px-3 font-normal text-slate-100 placeholder:text-slate-500',
    'focus:outline-none focus-visible:ring-4 focus-visible:ring-amber-300/60',
    kind === 'select' ? 'cursor-pointer' : 'w-full',
    TONES[tone],
    className,
  ]
    .filter(Boolean)
    .join(' ');
