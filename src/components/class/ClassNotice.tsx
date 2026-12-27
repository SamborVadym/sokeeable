import { useClassNotice } from '../../hooks/useClassNotice';
import { useI18n } from '../../hooks/useI18n';
import { cardClass } from '../../utils/cardClass';
import { Button, ButtonLink } from '../Button';

/**
 * Vadym (2026-12-27): Play again brings in the same students if they are still on the site. On any page, a student
 * whose teacher started a new game sees this notice with a link into it. It never takes the focus; the message sits in
 * a live region that is always there, so screen readers hear it when it appears.
 */
export const ClassNotice = () => {
  const { t } = useI18n();
  const { invite, path, close } = useClassNotice();
  return (
    <section
      aria-label={invite ? t('classNotice.label') : undefined}
      className={invite ? `${cardClass('notice')} pointer-events-auto flex w-full max-w-sm flex-col gap-3 text-left` : 'contents'}
    >
      <output className={invite ? 'text-slate-100' : undefined}>{invite && t('classNotice.text', { game: t(`game.${invite.game}.title`) })}</output>
      {invite && path && (
        <div className="flex flex-wrap items-center gap-2">
          <ButtonLink to={path} variant="primary" size="sm" onClick={close}>
            {t('classNotice.join')}
          </ButtonLink>
          <Button variant="secondary" size="sm" onClick={close}>
            {t('classNotice.close')}
          </Button>
        </div>
      )}
    </section>
  );
};
