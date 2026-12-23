import { useI18n } from '../hooks/useI18n';
import type { CheerMood } from '../types/mascot';
import { cheerLine } from '../utils/mascot';
import { Mascot } from './Mascot';

type Props = {
  /** Was the round good (Kee cheers) or not (Kee encourages)? */
  mood: CheerMood;
  /** A number from the round (the score), which picks Kee's line. */
  seed: number;
};

/** Kee at the top of an end screen, saying one short line in a speech bubble. The same in every game. */
export const MascotCheer = ({ mood, seed }: Props) => {
  const { t } = useI18n();
  return (
    <div className="flex items-end gap-3" data-testid="mascot-cheer">
      <Mascot mood={mood} size={72} />
      <p className="mb-5 rounded-2xl rounded-bl-sm bg-slate-800 px-4 py-2.5 font-bold text-slate-100 ring-1 ring-slate-700">
        {t(cheerLine(mood, seed))}
      </p>
    </div>
  );
};
