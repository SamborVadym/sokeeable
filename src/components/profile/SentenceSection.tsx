import { useI18n } from '../../hooks/useI18n';
import { useSentenceStats } from '../../hooks/useSentenceStats';
import { percent, seconds, topicName, weakestFirst } from '../../utils/sentenceStats';
import { ProfileSection } from './ProfileSection';
import { ButtonLink } from '../Button';
import { cardClass, statLayout } from '../../utils/cardClass';

/**
 * Sentence Builder: sentences solved, the share right on the first try, times, streaks, accuracy by topic (weakest
 * first) and the tricky sentences with a button to practise them. Hidden until played.
 */
export const SentenceSection = () => {
  const { t, language } = useI18n();
  const stats = useSentenceStats();
  if (!stats || (stats.answered === 0 && stats.tricky.length === 0)) return null;
  const time = (ms: number | null) => (ms === null ? '–' : t('sentences.seconds', { value: seconds(ms).toLocaleString(language) }));
  const totals = [
    { label: t('sentences.solved'), value: stats.solved.toLocaleString(language) },
    { label: t('sentences.firstTry'), value: `${percent(stats.firstTry, stats.answered)}%` },
    { label: t('sentences.average'), value: time(stats.averageMs) },
    { label: t('sentences.fastest'), value: time(stats.bestMs) },
    { label: t('sentences.best'), value: stats.best.toLocaleString(language) },
    { label: t('sentences.days'), value: stats.dayStreak.toLocaleString(language) },
  ];
  return (
    <ProfileSection title={t('sentences.title')}>
      <div className="flex flex-col gap-5">
        <dl className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {totals.map(({ label, value }) => (
            <div key={label} className={`${cardClass('tile')} ${statLayout}`}>
              <dt className="text-sm text-slate-400">{label}</dt>
              <dd className="text-xl font-extrabold">{value}</dd>
            </div>
          ))}
        </dl>
        {stats.topics.length > 0 && (
          <div className="flex flex-col gap-2">
            <h3 className="font-bold text-slate-100">{t('sentences.topics')}</h3>
            <ul className="flex flex-wrap gap-2">
              {weakestFirst(stats.topics).map(({ topic, answered, firstTry }) => (
                <li key={topic} className="rounded-full border border-slate-700 px-3 py-1 text-sm text-slate-300">
                  {topicName(topic)} {percent(firstTry, answered)}%
                </li>
              ))}
            </ul>
          </div>
        )}
        {stats.tricky.length > 0 && (
          <div className="flex flex-col gap-3">
            <h3 className="font-bold text-slate-100">{t('sentences.tricky')}</h3>
            <ul className="flex flex-col gap-2">
              {stats.tricky.map(({ id, sentence, translationUk, misses }) => (
                <li key={id} className={`${cardClass('tile')} flex flex-col gap-0.5`}>
                  <span lang="en" className="font-semibold text-slate-100">
                    {sentence}
                  </span>
                  <span lang="uk" className="text-sm text-slate-300">
                    {translationUk}
                  </span>
                  <span className="text-sm text-slate-400">{t('sentences.misses', { count: misses })}</span>
                </li>
              ))}
            </ul>
            <ButtonLink to="/sentence-builder?practice=1" className="self-start">
              {t('sentences.practise')}
            </ButtonLink>
          </div>
        )}
      </div>
    </ProfileSection>
  );
};
