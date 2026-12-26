import { Button } from '../../../components/Button';
import { Chip } from '../../../components/Chip';
import { cardClass } from '../../../utils/cardClass';
import type { WordGroupsGame } from '../hooks/useWordGroups';
import { useI18n } from '../hooks/useI18n';
import { SIZES } from '../utils/settings';

type Props = { game: WordGroupsGame };

/** The start screen: how it works, an example, Easy or Hard, whether it counts, and Start. */
export const GroupsIntro = ({ game }: Props) => {
  const { t } = useI18n();
  const loading = game.state.phase === 'loading';
  return (
    <section className="flex flex-col items-start gap-5">
      <p className="max-w-xl text-slate-300">{t('intro.text')}</p>
      <p className={`${cardClass('note')} max-w-xl text-slate-300`}>
        <span className="font-semibold text-green-300">{t('intro.example')}</span>{' '}
        <span lang="en" className="font-semibold text-slate-100">
          {t('intro.exampleWords')}
        </span>{' '}
        {t('intro.exampleGroup')}
      </p>
      <fieldset className="flex flex-col gap-2">
        <legend className="mb-2 text-sm font-semibold tracking-wide text-green-300 uppercase">{t('intro.size')}</legend>
        <div className="flex flex-wrap gap-2">
          {SIZES.map((size) => (
            <Chip key={size} active={game.size === size} onClick={() => game.pickSize(size)}>
              {t(`intro.size.${size}`)}
            </Chip>
          ))}
        </div>
        <p className="text-sm text-slate-400">{t(`intro.sizeNote.${game.size}`)}</p>
      </fieldset>
      <p className="max-w-xl text-sm text-slate-400">{game.signedIn ? t('intro.counts') : t('intro.signIn')}</p>
      <Button size="lg" disabled={loading} onClick={game.start}>
        {loading ? t('intro.loading') : t('intro.start')}
      </Button>
    </section>
  );
};
