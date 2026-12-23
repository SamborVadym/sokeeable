import type { ButtonSize, ButtonStyle, ButtonVariant } from '../types/button';

/** One height and one corner radius per size, so buttons side by side are always level. Only the width differs. */
const SIZES: Record<ButtonSize, string> = {
  sm: 'h-9 px-3 text-sm',
  md: 'h-11 px-5',
  lg: 'h-14 px-8 text-lg',
};

const VARIANTS: Record<ButtonVariant, string> = {
  primary: 'btn-primary',
  secondary: 'btn-secondary',
  quiet: 'bg-slate-700 text-slate-100',
  light: 'bg-slate-100 text-slate-900',
  danger: 'bg-rose-400 text-slate-900',
  'danger-soft': 'bg-slate-800 text-rose-300',
  success: 'bg-emerald-400 text-slate-900',
  /** A menu link that isn't the open page: no box until hovered. The open page uses `secondary`. */
  nav: 'bg-transparent text-slate-300 hover:bg-slate-800 hover:text-slate-100',
  link: 'bg-transparent px-2 text-sm text-amber-300 underline-offset-4 hover:underline',
};

/** The class list of every button and button-like link on the platform. */
export const buttonClass = ({ variant = 'primary', size = 'md', fullWidth = false, className = '' }: ButtonStyle = {}) =>
  ['btn rounded-xl gap-2', SIZES[size], VARIANTS[variant], fullWidth ? 'w-full' : '', className]
    .filter(Boolean)
    .join(' ');
