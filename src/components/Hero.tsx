import { useI18n } from '../hooks/useI18n';
import { ButtonLink } from './Button';

const POINTS = ['hero.point1', 'hero.point2', 'hero.point3'] as const;

export const Hero = () => {
  const { t } = useI18n();
  return (
    <section className="flex flex-col items-start gap-5 py-6 sm:py-10">
      <p className="rounded-full bg-emerald-400/15 px-4 py-1 text-sm font-bold text-emerald-400 ring-1 ring-emerald-400/30">
        {t('hero.badge')}
      </p>
      <h1 className="text-4xl leading-tight font-extrabold text-slate-100 sm:text-5xl">{t('hero.title')}</h1>
      <p className="max-w-2xl text-lg text-slate-300">{t('hero.text')}</p>
      <ul className="flex flex-col gap-2 text-slate-300 sm:flex-row sm:flex-wrap sm:gap-x-6">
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
    </section>
  );
};
