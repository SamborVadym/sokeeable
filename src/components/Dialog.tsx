import type { MouseEvent, ReactNode, RefObject, SyntheticEvent } from 'react';
import { useI18n } from '../hooks/useI18n';

type Props = {
  title: string;
  titleId: string;
  dialogRef: RefObject<HTMLDialogElement | null>;
  onCancel: (event: SyntheticEvent<HTMLDialogElement>) => void;
  onClose: () => void;
  children: ReactNode;
  /** For a question with its own buttons (Yes / No): no ✕ in the corner. */
  hideClose?: boolean;
  /** The id of the text that explains the dialog, for screen readers. */
  describedBy?: string;
  testId?: string;
  /** Fires for a click on the dimmed backdrop, which lands on the dialog element itself. */
  onBackdropClick?: (event: MouseEvent<HTMLDialogElement>) => void;
  /** Hides the page behind completely instead of dimming it (the board of a turn the player left). */
  solid?: boolean;
};

/** The frame of every modal: title, close button, content. The behaviour comes from `useDialog`. */
export const Dialog = ({ title, titleId, dialogRef, onCancel, onClose, children, hideClose = false, describedBy, testId, onBackdropClick, solid = false }: Props) => {
  const { t } = useI18n();
  return (
    // The backdrop only closes on click; keyboard users close with Esc (the cancel event) or a button.
    // oxlint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-noninteractive-element-interactions
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      aria-describedby={describedBy}
      data-testid={testId}
      onCancel={onCancel}
      onClick={onBackdropClick}
      className={`m-auto w-[min(26rem,calc(100%-2rem))] rounded-3xl bg-slate-800 p-6 text-slate-100 shadow-2xl ${solid ? 'backdrop:bg-slate-900' : 'backdrop:bg-black/60'}`}
    >
      <div className="mb-5 flex items-start justify-between gap-3">
        <h2 id={titleId} className="text-xl font-extrabold">
          {title}
        </h2>
        {!hideClose && (
          <button type="button" onClick={onClose} aria-label={t('dialog.close')} className="btn btn-icon size-9 bg-slate-700">
            <span aria-hidden="true">✕</span>
          </button>
        )}
      </div>
      {children}
    </dialog>
  );
};
