import { Link } from 'react-router';
import { badgeAnchor } from '../utils/achievements';
import { useCountUp } from '../hooks/useCountUp';
import { useI18n } from '../hooks/useI18n';
import { useRoundRewards } from '../hooks/useRoundRewards';
import type { RoundRewards as Rewards } from '../types/rewards';
import { noRewards } from '../utils/rewards';

const PILL = 'reward-pop inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-bold ring-1';

/** The league points, counting up on screen; screen readers hear the final number once. */
const Points = ({ count }: { count: number }) => {
  const { t } = useI18n();
  const shown = useCountUp(count);
  return (
    <span className={`${PILL} bg-amber-400/10 text-amber-300 ring-amber-400/40`}>
      <span aria-hidden="true">⚡</span>
      <span aria-hidden="true">{t('rewards.points', { count: shown })}</span>
      <span className="sr-only">{t('rewards.points', { count })}</span>
    </span>
  );
};

const Pills = ({ rewards }: { rewards: Rewards }) => {
  const { t } = useI18n();
  const { points, streak, goal, badges } = rewards;
  // Each one pops in a moment after the one before.
  const first = points > 0 ? 1 : 0;
  const delay = (place: number) => ({ animationDelay: `${place * 150}ms` });
  const afterStreak = first + (streak === null ? 0 : 1);
  const afterGoal = afterStreak + (goal ? 1 : 0);
  return (
    <>
      <span className="sr-only">{t('rewards.label')}</span>
      {points > 0 && <Points count={points} />}
      {streak !== null && (
        <span className={`${PILL} bg-orange-400/10 text-orange-300 ring-orange-400/40`} style={delay(first)}>
          <span aria-hidden="true">🔥</span>
          {t('rewards.streak', { count: streak })}
        </span>
      )}
      {goal && (
        <span className={`${PILL} bg-emerald-400/10 text-emerald-400 ring-emerald-400/40`} style={delay(afterStreak)}>
          <span aria-hidden="true">🎯</span>
          {t('rewards.goal')}
        </span>
      )}
      {badges.map((badge, i) => (
        <Link
          key={badge.id}
          to={`/profile#${badgeAnchor(badge.id)}`}
          className={`${PILL} bg-fuchsia-400/10 text-fuchsia-300 ring-fuchsia-400/40 underline-offset-4 hover:underline focus:outline-none focus-visible:ring-4 focus-visible:ring-amber-300/60`}
          style={delay(afterGoal + i)}
        >
          <span aria-hidden="true">{badge.emoji}</span>
          {/* The first level is a new badge; a later one, a level up. */}
          {t(badge.level === 1 ? 'rewards.badge' : 'rewards.badgeUp', { name: t(`achievement.${badge.id}.name`), level: badge.level })}
          <span className="sr-only">{t('rewards.badgeOpen')}</span>
          <span aria-hidden="true">→</span>
        </Link>
      ))}
    </>
  );
};

/**
 * What the round earned the signed-in player, under Kee on every end screen: league points, the streak, today's goal and
 * new badge levels. Announced once when it arrives; nothing shows signed out or when the round earned nothing.
 */
export const RoundRewards = ({ align = 'center' }: { align?: 'center' | 'start' }) => {
  const rewards = useRoundRewards();
  return (
    <output className={`flex flex-wrap gap-2 ${align === 'center' ? 'justify-center' : 'justify-start'}`} data-testid="round-rewards">
      {rewards !== null && !noRewards(rewards) && <Pills rewards={rewards} />}
    </output>
  );
};
