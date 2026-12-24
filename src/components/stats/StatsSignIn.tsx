import { useOpenSignIn } from '../../hooks/useAuth';
import { useI18n } from '../../hooks/useI18n';
import { cardClass } from '../../utils/cardClass';
import { Button, ButtonLink } from '../Button';

/** What a signed-out visitor sees on /stats instead of the boards: why they are for players, and a way to sign in. */
export const StatsSignIn = () => {
  const { t } = useI18n();
  const openSignIn = useOpenSignIn();
  return (
    <section className={`flex max-w-2xl flex-col gap-4 ${cardClass('hero')}`}>
      <p className="text-slate-200">{t('stats.signedOut')}</p>
      <div className="flex flex-wrap gap-3">
        <Button onClick={openSignIn}>
          {t('account.signIn')}
        </Button>
        <ButtonLink to="/games" variant="secondary">
          {t('stats.signedOutGames')}
        </ButtonLink>
      </div>
    </section>
  );
};
