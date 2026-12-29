import { MascotLoading } from '../../../components/MascotLoading';
import type { DailyStatus } from '../types/daily';
import type { Stats } from '../types/stats';
import { StatsPanel } from './StatsPanel';
import { StreakCalendar } from './StreakCalendar';
import { useI18n } from '../hooks/useI18n';
import { useResetTimes } from '../../../hooks/useResetTimes';
import { Button } from '../../../components/Button';
import { Alert } from '../../../components/Alert';
import { cardClass } from '../../../utils/cardClass';

type Props = {
  minutes: number;
  minLength: number;
  daily?: DailyStatus | undefined;
  stats?: Stats | undefined;
  onStart: () => void;
  onStartDaily?: (() => void) | undefined;
  /** A round is being loaded from the database. */
  starting?: boolean;
  /** No round could be loaded (no connection and no bundled words). */
  startFailed?: boolean;
  /** Opened from a friend's shared result: "Play" gives a different big word. */
  fromFriend?: boolean;
};


export const StartScreen = ({ minutes, minLength, daily, stats, onStart, onStartDaily, starting = false, startFailed = false, fromFriend = false }: Props) => {
  const { t } = useI18n();
  const { day } = useResetTimes();
  return (
    <section className="flex flex-col items-center gap-6 text-center">
      {fromFriend && (
        <p className={`${cardClass('note')} max-w-md text-slate-200`} data-testid="from-friend">
          {t('start.fromFriend')}
        </p>
      )}
      <p className="max-w-md text-lg text-slate-300">
        {t('start.intro', { minutes: t('minutes', { count: minutes }) })}
      </p>
      <ul className="list-inside list-disc text-left text-slate-400">
        <li>{t('start.ruleWords', { letters: t('letters', { count: minLength }) })}</li>
        <li>{t('start.ruleLetters')}</li>
        <li>{t('start.ruleOnce')}</li>
        <li>{t('start.ruleInput')}</li>
      </ul>
      <div className="flex flex-wrap justify-center gap-3">
        <Button size="lg" onClick={onStart} disabled={starting}>
          {t('start.start')}
        </Button>
        {onStartDaily && (
          <Button size="lg" variant="secondary" onClick={onStartDaily} disabled={starting}>
            {t('start.daily')}
          </Button>
        )}
      </div>
      {starting && <MascotLoading text={t('start.loadingRound')} />}
      {startFailed && (
        <Alert>
          {t('start.roundError')}
        </Alert>
      )}
      {daily && (
        <p className="text-slate-400" data-testid="daily-status">
          {t('start.dailyInfo')}{' '}
          {daily.playedToday ? `${t('start.dailyDone')} ${t('start.dailyNext', { time: day })} ` : ''}
          {t('start.dailyStreak')} <strong className="text-amber-400">{daily.streak}</strong>{' '}
          {t('unit.days', { count: daily.streak })}
        </p>
      )}
      {daily && <StreakCalendar days={daily.calendar} />}
      {stats && <StatsPanel stats={stats} />}
    </section>
  );
};
