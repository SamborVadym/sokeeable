import { Alert } from '../../../components/Alert';
import { Button, ButtonLink } from '../../../components/Button';
import { MISTAKE_GAMES } from '../../../lib/mistakes';
import { cardClass } from '../../../utils/cardClass';
import type { MyMistakesGame } from '../hooks/useMyMistakes';
import { useI18n } from '../hooks/useI18n';

type Props = { game: MyMistakesGame };

/** Links to the three games whose mistakes come here, all the same size. */
const GameLinks = () => {
  const { t } = useI18n();
  return (
    <div className="flex flex-wrap gap-3">
      {MISTAKE_GAMES.map((id) => (
        <ButtonLink key={id} to={`/${id}`} size="md" variant="secondary">
          {t(`game.${id}`)}
        </ButtonLink>
      ))}
    </div>
  );
};

/**
 * The start screen: how it works, how many mistakes there are from each game, and Start. Signed out it invites the
 * visitor to sign in; with no mistakes it says so and links to the three games.
 */
export const MistakesIntro = ({ game }: Props) => {
  const { t } = useI18n();
  const { state, count } = game;
  const loading = state.phase === 'loading';
  if (!game.canPlay) {
    return (
      <section className="flex max-w-xl flex-col items-start gap-4">
        <p className="text-slate-300">{t('intro.signIn')}</p>
        <GameLinks />
      </section>
    );
  }
  const none = state.phase === 'empty' || count?.total === 0;
  if (none) {
    return (
      <section className="flex max-w-xl flex-col items-start gap-4">
        <p data-testid="mistakes-none" className="text-slate-300">
          {t('intro.none')}
        </p>
        <GameLinks />
      </section>
    );
  }
  return (
    <section className="flex max-w-xl flex-col items-start gap-5">
      <p className="text-slate-300">{t('intro.text')}</p>
      {count && (
        <div className={`${cardClass('note')} flex w-full flex-col gap-2`}>
          <p className="font-semibold text-slate-100">{t('intro.count', { count: count.total })}</p>
          <ul className="flex flex-col gap-1 text-slate-300">
            {MISTAKE_GAMES.filter((id) => count[id] > 0).map((id) => (
              <li key={id}>
                {t(`game.${id}`)}: <span className="font-semibold text-blue-300">{count[id]}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
      <p className="text-sm text-slate-400">{t('intro.points')}</p>
      {state.phase === 'failed' && <Alert>{t('intro.failed')}</Alert>}
      <Button size="lg" disabled={loading} onClick={game.start}>
        {loading ? t('intro.loading') : t('intro.start')}
      </Button>
    </section>
  );
};
