import { MascotLoading } from '../MascotLoading';
import { useAchievements, useBadgeTarget } from '../../hooks/useAchievements';
import { useAvatarUrl } from '../../hooks/useAvatar';
import { useI18n } from '../../hooks/useI18n';
import { useDisplayName } from '../../hooks/useIdentity';
import type { AchievementGroup, AchievementState } from '../../types/achievements';
import { badgeAnchor, levelShare, progressText } from '../../utils/achievements';
import { cardClass } from '../../utils/cardClass';
import { Avatar } from '../Avatar';
import { Mascot } from '../Mascot';
import { ProfileSection } from './ProfileSection';

const GROUPS: readonly AchievementGroup[] = ['platform', 'word-builder', 'typing-speed-test', 'english-traps', 'grammar-quiz', 'sentence-builder', 'memory-match', 'picture-match', 'word-dice', 'swipe-cards', 'guess-the-word', 'listen-and-type', 'phrasal-verbs', 'irregular-verbs', 'word-groups', 'tense-detective', 'verb-shuffle', 'my-mistakes'];

/**
 * One badge: its emoji (grey until the first level), name, goal, levels as dots, and the bar towards the next level.
 * `target`: the address points at it (the end screen's "New badge!" link), so it stands out and takes the focus.
 */
const Badge = ({ state, target }: { state: AchievementState; target: boolean }) => {
  const { t, language } = useI18n();
  const { achievement, level } = state;
  const [key, params] = progressText(state, language);
  return (
    <li
      id={badgeAnchor(achievement.id)}
      tabIndex={target ? -1 : undefined}
      data-testid={`badge-${achievement.id}`}
      data-level={level}
      data-target={target || undefined}
      className={`${cardClass('tile')} flex items-start gap-3 scroll-mt-24 outline-none ${target ? 'reward-pop ring-2 ring-amber-400' : ''}`}
    >
      <span
        aria-hidden="true"
        className={`flex size-12 shrink-0 items-center justify-center rounded-full text-2xl ${level > 0 ? 'bg-amber-400/20 ring-2 ring-amber-400' : 'bg-slate-800 opacity-50 grayscale'}`}
      >
        {achievement.emoji}
      </span>
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <div className="flex items-baseline justify-between gap-2">
          <h4 className="font-bold text-slate-100">{t(`achievement.${achievement.id}.name`)}</h4>
          <span className="shrink-0 text-xs font-semibold text-slate-400">
            {t('achievements.level', { level, levels: achievement.levels.length })}
          </span>
        </div>
        <p className="text-sm text-slate-400">{t(`achievement.${achievement.id}.text`)}</p>
        <div aria-hidden="true" className="h-1.5 overflow-hidden rounded-full bg-slate-800">
          <div className="h-full rounded-full bg-amber-400" style={{ width: `${Math.round(levelShare(state) * 100)}%` }} />
        </div>
        <p className="text-xs text-slate-300">{t(key, params)}</p>
      </div>
    </li>
  );
};

/** The profile's badges, by game, and the avatar frames and helpers their levels unlock. */
export const AchievementsSection = () => {
  const { t } = useI18n();
  const achievements = useAchievements();
  const target = useBadgeTarget(achievements.loaded);
  const avatarUrl = useAvatarUrl();
  const name = useDisplayName();
  return (
    <ProfileSection title={t('achievements.title')}>
      <div className="flex flex-col gap-5">
        <p className="text-sm text-slate-400">{t('achievements.intro')}</p>
        {achievements.loaded ? (
          <p className="font-bold text-amber-300">{t('achievements.earned', { earned: achievements.earned, total: achievements.total })}</p>
        ) : (
          <MascotLoading text={t('achievements.loading')} />
        )}
        {GROUPS.map((group) => (
          <div key={group} className="flex flex-col gap-2">
            <h3 className="font-bold text-slate-200">{group === 'platform' ? t('achievements.platform') : t(`game.${group}.title`)}</h3>
            <ul className="grid gap-3 sm:grid-cols-2">
              {achievements.states
                .filter(({ achievement }) => achievement.group === group)
                .map((state) => (
                  <Badge key={state.achievement.id} state={state} target={state.achievement.id === target} />
                ))}
            </ul>
          </div>
        ))}

        <div className="flex flex-col gap-2">
          <h3 className="font-bold text-slate-200">{t('frames.title')}</h3>
          <p className="text-sm text-slate-400">{t('frames.text')}</p>
          <ul className="grid grid-cols-3 gap-3 sm:grid-cols-7">
            {achievements.frames.map((frame) => {
              const open = achievements.unlocked.includes(frame.id);
              const chosen = achievements.frame === frame.id;
              return (
                <li key={frame.id}>
                  <button
                    type="button"
                    data-testid={`frame-${frame.id}`}
                    aria-pressed={chosen}
                    disabled={!open}
                    onClick={() => achievements.pick(frame.id)}
                    className={`flex w-full flex-col items-center gap-1.5 rounded-2xl p-2 text-center ring-2 focus-visible:outline-2 focus-visible:outline-amber-300 disabled:cursor-not-allowed ${chosen ? 'ring-amber-400' : 'ring-transparent hover:ring-slate-600'}`}
                  >
                    <span className={open ? '' : 'opacity-40 grayscale'}>
                      <Avatar url={avatarUrl} name={name} className="size-12 text-sm" frame={frame} />
                    </span>
                    <span className="text-sm font-semibold text-slate-100">{t(`frames.${frame.id}`)}</span>
                    <span className="text-xs text-slate-400">
                      {open ? t(chosen ? 'frames.chosen' : 'frames.pick') : t('frames.need', { count: frame.levels })}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </div>

        <div className="flex flex-col gap-2">
          <h3 className="font-bold text-slate-200">{t('helpers.title')}</h3>
          <p className="text-sm text-slate-400">{t('helpers.text')}</p>
          <ul className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {achievements.helpers.map(({ id, unlock }) => {
              const open = achievements.helpersOpen.includes(id);
              const chosen = achievements.helper === id;
              return (
                <li key={id}>
                  <button
                    type="button"
                    data-testid={`helper-${id}`}
                    aria-pressed={chosen}
                    disabled={!open}
                    onClick={() => achievements.pickHelper(id)}
                    className={`flex h-full w-full flex-col items-center gap-1 rounded-2xl p-2 text-center ring-2 focus-visible:outline-2 focus-visible:outline-amber-300 disabled:cursor-not-allowed ${chosen ? 'ring-amber-400' : 'ring-transparent hover:ring-slate-600'}`}
                  >
                    <span className={open ? '' : 'opacity-40 grayscale'}>
                      <Mascot helper={id} size={64} />
                    </span>
                    <span className="text-sm font-semibold text-slate-100">{t(`helper.${id}.name`)}</span>
                    <span className="text-xs text-slate-400">{t(`helper.${id}.kind`)}</span>
                    <span className="text-xs text-slate-300">
                      {open || unlock === null
                        ? t(chosen ? 'helpers.chosen' : 'helpers.pick')
                        : t('helpers.need', { badge: t(`achievement.${unlock.badge}.name`), level: unlock.level })}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      </div>
    </ProfileSection>
  );
};
