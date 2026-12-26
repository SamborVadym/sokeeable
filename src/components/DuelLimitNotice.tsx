import { useI18n } from '../hooks/useI18n';
import { Alert } from './Alert';

type Props = { limit: number; className?: string };

/** Today's duels are used up (students' daily duel limit): the same words in every duel game. */
export const DuelLimitNotice = ({ limit, className }: Props) => {
  const { t } = useI18n();
  return <Alert className={className ?? ''}>{t('duelLimit.reached', { count: limit })}</Alert>;
};
