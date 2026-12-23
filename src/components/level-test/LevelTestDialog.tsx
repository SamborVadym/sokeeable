import { useDialog } from '../../hooks/useDialog';
import { useI18n } from '../../hooks/useI18n';
import type { EnglishLevel } from '../../types/learner';
import { Dialog } from '../Dialog';
import { LevelTest } from './LevelTest';

type Props = { current: EnglishLevel; onAccept: (level: EnglishLevel) => void; onClose: () => void };

/** The level test in a dialog of its own (on the profile). Taking the suggestion closes it. */
export const LevelTestDialog = ({ current, onAccept, onClose }: Props) => {
  const { t } = useI18n();
  const { dialogRef, handleCancel } = useDialog<HTMLButtonElement>(onClose);
  return (
    <Dialog title={t('levelTest.title')} titleId="level-test-title" dialogRef={dialogRef} onCancel={handleCancel} onClose={onClose}>
      <LevelTest
        current={current}
        focusIntro={false}
        onAccept={(level) => {
          onAccept(level);
          onClose();
        }}
        onBack={onClose}
      />
    </Dialog>
  );
};
