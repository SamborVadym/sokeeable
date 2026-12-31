import { useDuelShare } from '../hooks/useDuelShare';
import { useI18n } from '../hooks/useI18n';
import { buttonClass } from '../utils/buttonClass';
import { shareMessage } from '../utils/resultShare';
import { Button } from './Button';

type Props = {
  /** The game's lines: its name and the score, never an answer. */
  lines: readonly string[];
  /** The link (`gameShareUrl`): the game's start page. */
  url: string;
  /** The line asking a friend to try, when the game says more than the usual one. */
  invite?: string | undefined;
  /**
   * Vadym's challenge style (2026-12-31): the lines already say the game and what was done, so the message is the lines and
   * this challenge ("Can you beat my score? Play free on Sokeeable:"), without "on Sokeeable" or "Try it too:".
   */
  challenge?: string | undefined;
};

/**
 * "Share your result" on every game's end screen, the same everywhere (Vadym): the result, "Copy result" and the chat
 * apps of duel links. The page shows only the game's lines; "Try it too:" and the link go only into what is sent (Vadym).
 * The game gives its lines and link.
 */
export const ResultShare = ({ lines, url, invite, challenge }: Props) => {
  const { t } = useI18n();
  const message = challenge ? shareMessage(lines, challenge) : shareMessage(lines, invite ?? t('share.invite'), (game) => t('share.onSite', { game }));
  const share = useDuelShare(url, message);
  return (
    <section className="flex flex-col gap-2" aria-labelledby="result-share">
      <h2 id="result-share" className="text-lg font-semibold text-slate-100">
        {t('share.heading')}
      </h2>
      <pre data-testid="result-share" className="font-sans text-lg leading-6 whitespace-pre-wrap">
        {lines.join('\n')}
      </pre>
      <div className="flex flex-wrap gap-2">
        <Button type="button" variant="secondary" onClick={share.copy}>
          {t('share.copy')}
        </Button>
        {share.links.map((link) => (
          <a key={link.id} href={link.href} {...(link.newTab ? { target: '_blank', rel: 'noopener noreferrer' } : {})} className={buttonClass({ variant: 'secondary' })}>
            {link.label}
          </a>
        ))}
      </div>
      {share.copied && <output className={share.copied === 'copied' ? 'text-emerald-400' : 'text-rose-400'}>{share.copied === 'copied' ? t('share.copied') : t('share.copyFailed')}</output>}
    </section>
  );
};
