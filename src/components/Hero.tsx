import { Mascot } from './Mascot';
import { useHelper } from '../hooks/useAchievements';
import { useHomeTop } from '../hooks/useHomeTop';
import { useI18n } from '../hooks/useI18n';
import { ButtonLink } from './Button';
import { TodayCard } from './home/TodayCard';
import { TryWordBuilder } from './home/TryWordBuilder';

const POINTS = ['hero.point1', 'hero.point2', 'hero.point3'] as const;

/** Visitors: what Sokeeable is, beside a Word Builder round playing by itself. */
const Welcome = () => {
  const { t } = useI18n();
  return (
    <div className="flex flex-col items-start gap-5">
      <div className="flex items-center gap-3">
        <Mascot mood="happy" size={64} />
        <p className="rounded-full bg-emerald-400/15 px-4 py-1 text-sm font-bold text-emerald-400 ring-1 ring-emerald-400/30">
          {t('hero.badge')}
        </p>
      </div>
      <h1 className="text-4xl leading-tight font-extrabold text-slate-100 sm:text-5xl">{t('hero.title')}</h1>
      <p className="text-lg text-slate-300">{t('hero.text')}</p>
      <ul className="flex flex-col gap-2 text-slate-300">
        {POINTS.map((point) => (
          <li key={point} className="flex items-center gap-2">
            <span aria-hidden="true" className="text-amber-400">
              ✓
            </span>
            {t(point)}
          </li>
        ))}
      </ul>
      <ButtonLink to="/games" size="lg">
        {t('hero.cta')}
      </ButtonLink>
    </div>
  );
};

type BackProps = Pick<ReturnType<typeof useHomeTop>, 'name' | 'lastGame'>;

/** A signed-in player: their helper, a welcome by name, and a button straight into the game they opened last. */
const WelcomeBack = ({ name, lastGame }: BackProps) => {
  const { t } = useI18n();
  const helper = useHelper();
  const game = lastGame ? t(`game.${lastGame.id}.title`) : null;
  return (
    <div className="flex flex-col items-start gap-5">
      <Mascot mood="happy" helper={helper} size={64} />
      <h1 className="text-4xl leading-tight font-extrabold text-slate-100 sm:text-5xl">
        {name ? t('welcome.title', { name }) : t('welcome.titleNoName')}
      </h1>
      <p className="text-lg text-slate-300">{game ? t('welcome.textLast', { game }) : t('welcome.text')}</p>
      <div className="flex w-full flex-col gap-3 sm:w-auto sm:flex-row sm:flex-wrap">
        {lastGame && game && (
          <ButtonLink to={`${lastGame.path}?play=round`} size="lg">
            {t('welcome.continue', { game })} <span aria-hidden="true">→</span>
          </ButtonLink>
        )}
        <ButtonLink to="/games" size="lg" variant={lastGame ? 'secondary' : 'primary'}>
          {t('hero.cta')}
        </ButtonLink>
      </div>
    </div>
  );
};

/** The top of the home page: a welcome beside a live game (visitors) or beside today's progress (signed in). */
export const Hero = () => {
  const top = useHomeTop();
  return (
    <section className="grid items-center gap-8 py-6 sm:py-10 lg:grid-cols-2 lg:gap-10">
      {top.signedIn ? <WelcomeBack name={top.name} lastGame={top.lastGame} /> : <Welcome />}
      {top.signedIn ? <TodayCard progress={top.progress} review={top.review} dailyWord={top.dailyWord} /> : <TryWordBuilder />}
    </section>
  );
};
