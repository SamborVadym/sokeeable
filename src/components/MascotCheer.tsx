import { useHelper } from '../hooks/useAchievements';
import { useI18n } from '../hooks/useI18n';
import { useCountRound } from '../hooks/useVisitTracking';
import type { CheerMood } from '../types/mascot';
import { cheerLine } from '../utils/mascot';
import { Mascot } from './Mascot';
import { RoundRewards } from './RoundRewards';

type Props = {
  /** Was the round good (Kee cheers) or not (Kee encourages)? */
  mood: CheerMood;
  /** A number from the round (the score), which picks Kee's line. */
  seed: number;
  /** Centred on most end screens; at the start where the screen is lined up on the left (the typing test). */
  align?: 'center' | 'start';
};

/** Kee (or the helper the player picked) at the top of an end screen, saying one short line in a speech bubble, and what the round earned. The same in every game; it also counts the round for the owner's visit statistics. */
export const MascotCheer = ({ mood, seed, align = 'center' }: Props) => {
  const { t } = useI18n();
  const helper = useHelper();
  useCountRound();
  return (
    <div className={`flex flex-col gap-2 ${align === 'center' ? 'items-center' : 'items-start'}`}>
      <div className="flex items-end gap-3" data-testid="mascot-cheer">
        <Mascot mood={mood} helper={helper} size={72} />
        <p className="mb-5 rounded-2xl rounded-bl-sm bg-slate-800 px-4 py-2.5 font-bold text-slate-100 ring-1 ring-slate-700">
          {t(cheerLine(mood, seed))}
        </p>
      </div>
      <RoundRewards align={align} />
    </div>
  );
};
