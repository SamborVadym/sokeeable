import { useI18n } from '../hooks/useI18n';
import { Button } from '../../../components/Button';
import { EndGameButton } from '../../../components/EndGameButton';
import type { EndGame } from '../../../types/endGame';

interface ControlsProps {
  /** On a touch screen there is no Esc key, so the keyboard tip is hidden. */
  isTouch: boolean;
  onRestart: () => void;
  onNewText: () => void;
  /** Shown while a test is on (the countdown or typing). */
  end: EndGame | null;
}

export const Controls = ({ isTouch, onRestart, onNewText, end }: ControlsProps) => {
  const { t } = useI18n();
  return (
    <div className="flex flex-wrap items-center justify-center gap-3">
      <Button
        type="button"
        onClick={onRestart}
        variant="quiet"
      >
        {t('controls.restart')}
      </Button>
      <Button
        type="button"
        onClick={onNewText}
        variant="quiet"
      >
        {t('controls.newText')}
      </Button>
      {end && <EndGameButton {...end} text={t('end.text')} size="md" />}
      {!isTouch && <p className="self-center text-xs text-slate-500">{t('controls.tipEsc')}</p>}
    </div>
  );
};
