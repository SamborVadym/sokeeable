import { Button } from '../../../components/Button';
import { buttonClass } from '../../../utils/buttonClass';
import { duelShareLinks } from '../../../utils/duelShare';
import { useI18n } from '../hooks/useI18n';
import type { GuessFinish } from '../types/guess';
import { SHARE_URL, shareText } from '../utils/share';

export type Share = { state: 'idle' | 'busy' | 'done' | 'failed'; onCopy: () => void; title: string };

type Props = { finish: GuessFinish; share: Share };

/** Sharing the coloured squares (never the word): "Copy result" and the same chat apps as duel links. */
export const ResultShare = ({ finish, share }: Props) => {
  const { t } = useI18n();
  const text = shareText(finish, share.title);
  const message = text.slice(0, text.lastIndexOf(SHARE_URL)).trimEnd();
  return (
    <section className="flex flex-col gap-2">
      <h2 className="text-lg font-semibold text-slate-100">{t('share.heading')}</h2>
      <pre data-testid="guess-share" className="font-sans text-lg leading-6">
        {message}
      </pre>
      <div className="flex flex-wrap gap-2">
        <Button type="button" variant="secondary" onClick={share.onCopy}>
          {t('share.copy')}
        </Button>
        {duelShareLinks(SHARE_URL, message).map((link) => (
          <a key={link.id} href={link.href} {...(link.newTab ? { target: '_blank', rel: 'noopener noreferrer' } : {})} className={buttonClass({ variant: 'secondary' })}>
            {link.label}
          </a>
        ))}
      </div>
      {(share.state === 'done' || share.state === 'failed') && (
        <output className={share.state === 'done' ? 'text-emerald-400' : 'text-rose-400'}>{share.state === 'done' ? t('share.copied') : t('share.copyFailed')}</output>
      )}
    </section>
  );
};
