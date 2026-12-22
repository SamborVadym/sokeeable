import { useDuelShare } from '../hooks/useDuelShare';
import type { DuelInviteTexts } from '../types/duelShare';
import { buttonClass } from '../utils/buttonClass';
import { cardClass } from '../utils/cardClass';
import { Button } from './Button';
import { TextInput } from './Field';

type Props = { url: string; message: string; texts: DuelInviteTexts };

/** Sharing a duel's link, the same in every game: the link, "Copy link" and chat apps. The game gives the message and the texts. */
export const DuelShare = ({ url, message, texts }: Props) => {
  const share = useDuelShare(url, message);
  return (
    <div className={`${cardClass('note')} flex w-full flex-col gap-3 text-left`} data-testid="duel-invite">
      <p className="font-semibold text-slate-100">{texts.title}</p>
      <label className="flex flex-col gap-1 text-sm text-slate-300">
        {texts.linkLabel}
        <TextInput readOnly data-testid="duel-link" value={url} onFocus={(event) => event.target.select()} />
      </label>
      <div className="flex flex-wrap gap-2">
        <Button type="button" onClick={share.copy}>
          {texts.copy}
        </Button>
        {share.links.map((link) => (
          <a
            key={link.id}
            href={link.href}
            {...(link.newTab ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
            className={buttonClass({ variant: 'secondary' })}
          >
            {link.label}
          </a>
        ))}
      </div>
      {share.copied && (
        <output className={share.copied === 'copied' ? 'text-emerald-400' : 'text-rose-400'}>
          {share.copied === 'copied' ? texts.copied : texts.copyFailed}
        </output>
      )}
    </div>
  );
};
