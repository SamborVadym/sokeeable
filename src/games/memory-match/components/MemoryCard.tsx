import { useI18n } from '../hooks/useI18n';
import type { CardFace } from '../types/memory';
import type { CardBack } from '../utils/backs';

type Props = {
  index: number;
  face: CardFace | null;
  matched: boolean;
  /** Two cards up that don't match. */
  wrong: boolean;
  pending: boolean;
  back: CardBack;
  onFlip: (card: number) => void;
};

const stateOf = (up: boolean) => (up ? 'up' : 'down');

/** Each language has its own colour on the face, so an English card never looks like a translation. */
const LANG_STYLE = {
  en: { face: 'bg-sky-500/15', ring: 'ring-sky-400', tag: 'bg-sky-500/25 text-sky-300', text: 'text-sky-300' },
  uk: { face: 'bg-amber-500/15', ring: 'ring-amber-400', tag: 'bg-amber-500/25 text-amber-300', text: 'text-amber-300' },
  es: { face: 'bg-violet-500/15', ring: 'ring-violet-400', tag: 'bg-violet-500/25 text-violet-300', text: 'text-violet-300' },
} as const;

/** One card: the back (with its number for screen readers) until flipped, then the word; it turns over in 3D. */
export const MemoryCard = ({ index, face, matched, wrong, pending, back, onFlip }: Props) => {
  const { t } = useI18n();
  const up = face !== null;
  const style = face ? LANG_STYLE[face.lang] : null;
  let ring = style?.ring ?? 'ring-slate-700';
  if (matched) ring = 'ring-emerald-400';
  else if (wrong) ring = 'ring-rose-400';
  return (
    <button
      type="button"
      data-testid={`card-${index}`}
      data-state={matched ? 'matched' : stateOf(up)}
      disabled={matched}
      aria-label={up ? undefined : t('board.cardDown', { number: index + 1 })}
      onClick={() => onFlip(index)}
      className="group relative aspect-[3/4] w-full rounded-2xl perspective-[800px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-300 sm:aspect-[4/3]"
    >
      <span
        className={`absolute inset-0 rounded-2xl transition-transform duration-300 transform-3d motion-reduce:transition-none ${up ? 'rotate-y-180' : ''}`}
      >
        <span
          aria-hidden="true"
          data-back={back.id}
          className={`absolute inset-0 flex items-center justify-center rounded-2xl text-3xl font-black ring-1 backface-hidden group-hover:brightness-125 sm:text-4xl ${back.className} ${pending ? 'animate-pulse' : ''}`}
        >
          {back.symbol}
        </span>
        <span
          className={`absolute inset-0 overflow-hidden rounded-2xl bg-slate-800 ring-2 rotate-y-180 backface-hidden ${ring} ${matched ? 'opacity-70' : ''}`}
        >
          {/* A sign besides the green or red ring (WCAG 1.4.1); screen readers hear the pair from the board's message. */}
          {(matched || wrong) && (
            <span aria-hidden="true" className={`absolute top-1 right-1.5 text-sm font-black ${matched ? 'text-emerald-400' : 'text-rose-400'}`}>
              {matched ? '✓' : '✗'}
            </span>
          )}
          {face && style && (
            <span className={`flex size-full flex-col items-center justify-center gap-1 p-1.5 ${style.face}`}>
              <span className={`rounded-full px-2 py-0.5 text-[0.65rem] font-black tracking-wider sm:text-xs ${style.tag}`}>
                {t(`board.${face.lang}`)}
              </span>
              <span lang={face.lang} className={`text-center text-sm leading-tight font-bold break-words hyphens-auto sm:text-lg ${style.text}`}>
                {face.text}
              </span>
            </span>
          )}
        </span>
      </span>
    </button>
  );
};
