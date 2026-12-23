import { Button } from '../../../components/Button';
import { Chip } from '../../../components/Chip';
import { cardClass } from '../../../utils/cardClass';
import type { ListenGame } from '../hooks/useListenAndType';
import { useI18n } from '../hooks/useI18n';
import { KINDS } from '../utils/settings';

type Props = { game: ListenGame };

/** The start screen: how it works, words or sentences, clues for anyone who can't listen, and Start. */
export const ListenIntro = ({ game }: Props) => {
  const { t } = useI18n();
  const { settings, noVoice } = game;
  const loading = game.state.phase === 'loading';
  return (
    <section className="flex flex-col items-start gap-5">
      <p className="max-w-xl text-slate-300">{t('intro.text')}</p>
      <fieldset className="flex flex-col gap-2">
        <legend className="mb-2 text-sm font-semibold tracking-wide text-indigo-300 uppercase">{t('intro.kind')}</legend>
        <div className="flex flex-wrap gap-2">
          {KINDS.map((kind) => (
            <Chip key={kind} active={settings.kind === kind} onClick={() => game.pickKind(kind)}>
              {t(`intro.kind.${kind}`)}
            </Chip>
          ))}
        </div>
      </fieldset>
      {noVoice ? (
        <p data-testid="listen-no-voice" className={`${cardClass('note')} max-w-xl text-slate-300`}>
          {t('intro.noVoice')}
        </p>
      ) : (
        <fieldset className="flex max-w-xl flex-col gap-2">
          <legend className="mb-2 text-sm font-semibold tracking-wide text-indigo-300 uppercase">{t('intro.clues')}</legend>
          <div>
            <Chip active={settings.clues} onClick={game.toggleClues}>
              {t('intro.cluesChip')}
            </Chip>
          </div>
          <p className="text-sm text-slate-400">{t('intro.cluesNote')}</p>
        </fieldset>
      )}
      <p className="max-w-xl text-sm text-slate-400">{game.signedIn ? t('intro.counts') : t('intro.signIn')}</p>
      <Button size="lg" disabled={loading} onClick={game.start}>
        {loading ? t('intro.loading') : t('intro.start')}
      </Button>
    </section>
  );
};
