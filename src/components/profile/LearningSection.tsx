import { useI18n } from '../../hooks/useI18n';
import { useSettings } from '../../hooks/useSettings';
import { useLevelTestStep } from '../../hooks/useLevelTestStep';
import { useAppStore } from '../../store/appStore';
import { LANGUAGES, parseLanguage } from '../../utils/i18n';
import { LEVELS, parseLevel } from '../../utils/learner';
import { DAILY_GOALS, parseDailyGoal } from '../../utils/settings';
import { ProfileSection } from './ProfileSection';
import { Alert } from '../Alert';
import { Select } from '../Field';
import { Button } from '../Button';
import { LevelTestDialog } from '../level-test/LevelTestDialog';

/** English level, interface language and daily goal: they apply at once and are saved to the account. */
export const LearningSection = () => {
  const { t } = useI18n();
  const { settings, setLevel, setLanguage, setDailyGoal } = useSettings();
  const saved = useAppStore((state) => state.profile.saved);
  const levelTest = useLevelTestStep();
  return (
    <ProfileSection title={t('profile.learning')}>
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="flex flex-col gap-1">
        <label className="flex flex-col gap-1 font-bold">
          {t('account.level')}
          <Select value={settings.level} onChange={(event) => setLevel(parseLevel(event.target.value))}>
            {LEVELS.map((value) => (
              <option key={value} value={value}>
                {t(`level.${value}`)}
              </option>
            ))}
          </Select>
        </label>
        <span className="text-sm text-slate-400">{t('account.levelHint')}</span>
        <Button variant="link" size="sm" onClick={levelTest.show} className="-ml-2 self-start">
          {t('levelTest.openProfile')}
        </Button>
        </div>
        <label className="flex flex-col gap-1 font-bold">
          {t('profile.language')}
          <Select value={settings.language} onChange={(event) => setLanguage(parseLanguage(event.target.value))}>
            {LANGUAGES.map(({ value, label }) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </Select>
        </label>
        <label className="flex flex-col gap-1 font-bold">
          {t('dailyGoal.label')}
          <Select value={settings.dailyGoal} onChange={(event) => setDailyGoal(parseDailyGoal(event.target.value))}>
            {DAILY_GOALS.map((goal) => (
              <option key={goal} value={goal}>
                {t(`dailyGoal.${goal}`)}
              </option>
            ))}
          </Select>
        </label>
      </div>
      {saved === 'saved' && <output className="mt-3 block text-sm text-emerald-400">{t('profile.saved')}</output>}
      {saved === 'failed' && (
        <Alert className="mt-3 text-sm">
          {t('profile.saveFailed')}
        </Alert>
      )}
      {saved === null && <p className="mt-3 text-sm text-slate-400">{t('account.synced')}</p>}
      {levelTest.open && <LevelTestDialog current={settings.level} onAccept={setLevel} onClose={levelTest.hide} />}
    </ProfileSection>
  );
};
