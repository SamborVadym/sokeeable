import { useDuelShare } from '../hooks/useDuelShare';
import { useI18n } from '../hooks/useI18n';
import { buttonClass } from '../utils/buttonClass';
import { shareLines, shareMessage, type ShareParts } from '../utils/resultShare';
import { Button } from './Button';

type Props = ShareParts & {
  /** The link (`gameShareUrl`): the game's start page. */
  url: string;
  /** The game's question to beat the result ("Can you beat my score?"); "Play free on Sokeeable:" follows it. */
  challenge: string;
  /** What to ask instead when there is no result to beat; "Give it a try!" when left out. */
  invite?: string | undefined;
};

/**
 * "Share your result" on every game's end screen, the same everywhere (Vadym): the result, "Copy result" and the chat
 * apps of duel links. Every game uses Vadym's challenge style (2026-12-31): `result` is what the player scored, with the
 * game's emoji and name ("🎲 I scored 54 points in Word Dice!"), never an answer, or null when there is nothing to beat (a
 * score of 0); `detail` what they did ("I made 28 English words from random letters."), else `about`, what the game is
 * about ("You make English words from random letters."); `extra` more lines (Guess the Word's squares). The page shows the
 * lines; the call to play and the link go only into what is sent (Vadym).
 */
export const ResultShare = ({ url, challenge, invite, ...parts }: Props) => {
  const { t } = useI18n();
  const lines = shareLines(parts);
  const message = shareMessage(lines, t('share.call', { challenge: parts.result === null ? (invite ?? t('share.tryIt')) : challenge }));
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
