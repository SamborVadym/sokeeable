import { Button } from '../../../components/Button';
import { Chip } from '../../../components/Chip';
import { cardClass } from '../../../utils/cardClass';
import type { VerbGame } from '../hooks/useVerbShuffle';
import { useI18n } from '../hooks/useI18n';
import { MODES } from '../utils/settings';

type Props = { game: VerbGame };

/** The start screen: how it works, an example, Easy or Hard, whether it counts, and Start. */
export const VerbIntro = ({ game }: Props) => {
  const { t } = useI18n();
  const loading = game.state.phase === 'loading';
  return (
    <section className="flex flex-col items-start gap-5">
      <p className="max-w-xl text-slate-300">{t('intro.text')}</p>
      <div className={`${cardClass('note')} flex max-w-xl flex-col gap-1 text-slate-300`}>
        <p className="font-semibold text-yellow-300">{t('intro.example')}</p>
        <ul lang="en" className="flex flex-col gap-0.5 text-slate-100">
          <li>{t('intro.example1')}</li>
          <li>{t('intro.example2')}</li>
          <li>{t('intro.example3')}</li>
        </ul>
      </div>
      <fieldset className="flex flex-col gap-2">
        <legend className="mb-2 text-sm font-semibold tracking-wide text-yellow-300 uppercase">{t('intro.mode')}</legend>
        <div className="flex flex-wrap gap-2">
          {MODES.map((mode) => (
            <Chip key={mode} active={game.mode === mode} onClick={() => game.pickMode(mode)}>
              {t(`intro.mode.${mode}`)}
            </Chip>
          ))}
        </div>
        <p className="max-w-xl text-sm text-slate-400">{t(`intro.modeNote.${game.mode}`)}</p>
      </fieldset>
      <p className="max-w-xl text-sm text-slate-400">{game.signedIn ? t('intro.counts') : t('intro.signIn')}</p>
      <Button size="lg" disabled={loading} onClick={game.start}>
        {loading ? t('intro.loading') : t('intro.start')}
      </Button>
    </section>
  );
};
