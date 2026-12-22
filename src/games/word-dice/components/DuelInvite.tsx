import { DuelShare } from '../../../components/DuelShare';
import { useI18n } from '../hooks/useI18n';

type Props = { link: string; sender: string | null };

/** The duel's link to send to a friend (chat apps or "Copy link"); whoever opens it first becomes the opponent. */
export const DuelInvite = ({ link, sender }: Props) => {
  const { t } = useI18n();
  return (
    <DuelShare
      url={link}
      message={sender ? t('duel.inviteText', { name: sender }) : t('duel.inviteTextAnonymous')}
      texts={{ title: t('duel.invite'), linkLabel: t('duel.linkLabel'), copy: t('duel.copy'), copied: t('duel.copied'), copyFailed: t('duel.copyFailed') }}
    />
  );
};
