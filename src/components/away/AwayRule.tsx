import { useI18n } from '../../hooks/useI18n';
import type { TurnKind } from '../../types/turnAway';

type Props = { kind: TurnKind; className?: string };

/** The rule on leaving the game, shown with the button that starts a duel or class turn. */
export const AwayRule = ({ kind, className = '' }: Props) => {
  const { t } = useI18n();
  return <p className={`max-w-xl text-sm text-slate-400 ${className}`}>{t(kind === 'class' ? 'away.classRule' : 'away.duelRule')}</p>;
};
