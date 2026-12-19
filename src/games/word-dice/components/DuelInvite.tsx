import { Button } from '../../../components/Button';
import { useI18n } from '../hooks/useI18n';

type Props = { link: string; shared: 'copied' | 'failed' | null; onCopy: () => void };

/** The duel's link to send to a friend; whoever opens it signed in first becomes the opponent. */
export const DuelInvite = ({ link, shared, onCopy }: Props) => {
  const { t } = useI18n();
  return (
    <div className="flex flex-col gap-2 border-t border-slate-700 pt-4">
      <p className="text-slate-300">{t('duel.invite')}</p>
      <div className="flex flex-wrap items-center gap-2">
        <code data-testid="duel-link" className="max-w-full truncate rounded-xl bg-slate-900 px-3 py-2 text-sm text-slate-300">
          {link}
        </code>
        <Button type="button" size="sm" variant="secondary" onClick={onCopy}>
          {t('duel.copy')}
        </Button>
      </div>
      {shared === 'copied' && <output className="text-sm text-emerald-400">{t('duel.copied')}</output>}
      {shared === 'failed' && <p className="text-sm text-slate-400">{t('duel.copyFailed')}</p>}
    </div>
  );
};
