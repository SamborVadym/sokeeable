import { useI18n } from '../../hooks/useI18n';
import { useMyStats } from '../../hooks/useMyStats';
import { ActivityGrid } from './ActivityGrid';
import { ProfileSection } from './ProfileSection';
import { SpeedChart } from './SpeedChart';
import { cardClass } from '../../utils/cardClass';
import { tenthsOfSecond } from '../../utils/totals';

/** Your totals over every game, games played per game, records, typing speed over the last tests, and the last 12 weeks of play. */
export const StatsSection = () => {
  const { t, language } = useI18n();
  const mine = useMyStats();
  if (!mine) return null;
  const { records, speed, activity, progress } = mine;
  const totals = [
    { label: t('myStats.played'), value: records.games.reduce((sum, { count }) => sum + count, 0) },
    { label: t('myStats.gamesTried'), value: records.games.length },
    { label: t('myStats.wordsFound'), value: records.wordsFound },
    { label: t('myStats.streak'), value: progress.streak },
  ];
  const noRecords = records.bestWords.length === 0 && records.bestWpm.length === 0 && records.memoryFastestMs === null && records.diceBest === null;
  return (
    <ProfileSection title={t('myStats.title')}>
      <div className="flex flex-col gap-6">
        <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {totals.map(({ label, value }) => (
            <div key={label} className={`${cardClass('tile')} flex flex-col-reverse`}>
              <dt className="text-sm text-slate-400">{label}</dt>
              <dd className="text-xl font-extrabold">{value.toLocaleString(language)}</dd>
            </div>
          ))}
        </dl>

        {records.games.length > 0 && (
          <div className="flex flex-col gap-2">
            <h3 className="font-bold">{t('myStats.byGame')}</h3>
            <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {records.games.map(({ game, count }) => (
                <div key={game} className={`${cardClass('tile')} flex flex-col-reverse`}>
                  <dt className="text-sm text-slate-400">{t(`game.${game}.title`)}</dt>
                  <dd className="text-xl font-extrabold">{count.toLocaleString(language)}</dd>
                </div>
              ))}
            </dl>
          </div>
        )}

        <div className="flex flex-col gap-2">
          <h3 className="font-bold">{t('myStats.records')}</h3>
          {noRecords ? (
            <p className="text-slate-400">{t('myStats.noRecords')}</p>
          ) : (
            <ul className="flex flex-col gap-1 text-slate-300">
              {records.bestWords.map(({ minutes, words }) => (
                <li key={`w${minutes}`}>{t('myStats.bestWords', { minutes, words })}</li>
              ))}
              {records.bestWpm.map(({ seconds, wpm }) => (
                <li key={`t${seconds}`}>{t('myStats.bestWpm', { seconds, wpm })}</li>
              ))}
              {records.memoryFastestMs !== null && (
                <li>
                  {t('myStats.bestMemory', {
                    seconds: tenthsOfSecond(records.memoryFastestMs).toLocaleString(language, { minimumFractionDigits: 1, maximumFractionDigits: 1 }),
                  })}
                </li>
              )}
              {records.diceBest !== null && <li>{t('myStats.bestDice', { score: records.diceBest })}</li>}
            </ul>
          )}
        </div>

        <SpeedChart chart={speed} />
        <ActivityGrid days={activity} />
      </div>
    </ProfileSection>
  );
};
