import { MascotCheer } from '../../../components/MascotCheer';
import { Button } from '../../../components/Button';
import { HomeButton } from '../../../components/HomeButton';
import { useI18n } from '../hooks/useI18n';
import { PAIRS } from '../utils/board';

type Props = { found: number; onAgain: () => void };

/** A board left with End game: how far the player got, and a new board at once. */
export const MemoryEnded = ({ found, onAgain }: Props) => {
  const { t } = useI18n();
  return (
    <section aria-label={t('ended.title')} className="flex flex-col items-start gap-4">
      <h2 className="text-xl font-extrabold text-slate-100">{t('ended.title')}</h2>
      <MascotCheer mood="encourage" seed={found} />
      <p data-testid="memory-ended" className="text-slate-300">
        {t('ended.text', { found, total: PAIRS })}
      </p>
      <div className="flex flex-wrap gap-3">
        <Button type="button" onClick={onAgain}>
          {t('results.again')}
        </Button>
        <HomeButton />
      </div>
    </section>
  );
};
