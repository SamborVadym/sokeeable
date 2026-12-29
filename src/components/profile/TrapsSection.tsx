import { useI18n } from '../../hooks/useI18n';
import { useTrapsStats } from '../../hooks/useTrapsStats';
import { trapsAccuracy } from '../../utils/trapsStats';
import { ProfileSection } from './ProfileSection';
import { cardClass, statLayout } from '../../utils/cardClass';

/** English Traps: the longest streak without mistakes, traps answered and how many right. Hidden until played. */
export const TrapsSection = () => {
  const { t, language } = useI18n();
  const stats = useTrapsStats();
  if (!stats || stats.answered === 0) return null;
  const totals = [
    { label: t('traps.best'), value: stats.best.toLocaleString(language) },
    { label: t('traps.answered'), value: stats.answered.toLocaleString(language) },
    { label: t('traps.accuracy'), value: `${trapsAccuracy(stats)}%` },
  ];
  return (
    <ProfileSection title={t('traps.title')}>
      <dl className="grid grid-cols-3 gap-3">
        {totals.map(({ label, value }) => (
          <div key={label} className={`${cardClass('tile')} ${statLayout}`}>
            <dt className="text-sm text-slate-400">{label}</dt>
            <dd className="text-xl font-extrabold">{value}</dd>
          </div>
        ))}
      </dl>
    </ProfileSection>
  );
};
