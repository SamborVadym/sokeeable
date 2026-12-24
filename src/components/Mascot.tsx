import type { HelperId, MascotMood } from '../types/mascot';
import { ANIMALS } from './MascotAnimals';
import { Extras, Face } from './MascotFace';

type Props = {
  mood?: MascotMood;
  /** Kee (the default, and always in the logo and the site's messages) or the animal friend the player picked. */
  helper?: HelperId;
  /** Width and height in px. */
  size?: number;
  className?: string;
};

/** Kee's own body: an amber speech bubble with the face in the middle. */
const Kee = ({ mood }: { mood: MascotMood }) => (
  <>
    <path d="M38 80L30 102L58 82Z" fill="#fbbf24" stroke="#b45309" strokeWidth={2.5} strokeLinejoin="round" />
    <rect x={18} y={20} width={84} height={64} rx={30} fill="#fbbf24" stroke="#b45309" strokeWidth={2.5} />
    <path d="M36 82L56 82" stroke="#fbbf24" strokeWidth={4} />
    <g transform="translate(60 52)">
      <Face mood={mood} />
    </g>
  </>
);

/**
 * Kee, Sokeeable's mascot: an amber speech bubble (the "kee" of the logo) that talks to the player, or one of the
 * animal friends a badge unlocks. Always decorative (`aria-hidden`): whatever it says is written next to it as text.
 */
export const Mascot = ({ mood = 'neutral', helper = 'kee', size = 64, className = '' }: Props) => {
  const Animal = helper === 'kee' ? Kee : ANIMALS[helper];
  return (
    <svg
      viewBox="0 0 120 120"
      width={size}
      height={size}
      aria-hidden="true"
      focusable="false"
      data-mood={mood}
      data-helper={helper}
      className={`mascot mascot-${mood} shrink-0 ${className}`}
    >
      <g className="mascot-body">
        <Animal mood={mood} />
      </g>
      <Extras mood={mood} />
    </svg>
  );
};
