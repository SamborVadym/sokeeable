import { useI18n } from '../hooks/useI18n';
import type { DuelView } from '../types/duel';
import { duelInvite, duelUrl } from '../utils/duel';
import { DuelShare } from '../../../components/DuelShare';

/** Sharing a duel's link: chat apps, and "Copy link". The message names who challenges, never the word. */
export const DuelInvite = ({ duel }: { duel: DuelView }) => {
  const { t } = useI18n();
  return (
    <DuelShare
      url={duelUrl(duel.id)}
      message={duelInvite(duel.creator.name, t)}
      texts={{ title: t('duel.inviteTitle'), linkLabel: t('duel.linkLabel'), copy: t('duel.copy'), copied: t('duel.copied'), copyFailed: t('duel.copyFailed') }}
    />
  );
};
