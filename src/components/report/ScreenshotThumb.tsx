import { useBlobImage } from '../../hooks/useBlobImage';
import { useI18n } from '../../hooks/useI18n';
import type { Screenshot } from '../../types/bugReport';

type Props = { shot: Screenshot; onRemove: (id: number) => void };

/** A chosen screenshot, small, with a button that takes it off the report. */
export const ScreenshotThumb = ({ shot, onRemove }: Props) => {
  const { t } = useI18n();
  const image = useBlobImage(shot.blob);
  const label = t('bugReport.screenshots.remove', { name: shot.name });
  return (
    <li className="relative">
      <img ref={image} alt={shot.name} className="size-24 rounded-xl bg-slate-900 object-cover ring-1 ring-slate-700" />
      <button
        type="button"
        onClick={() => onRemove(shot.id)}
        aria-label={label}
        title={label}
        className="btn btn-icon absolute -top-2 -right-2 size-8 bg-slate-700 text-slate-100"
      >
        <svg aria-hidden="true" viewBox="0 0 24 24" className="size-4" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round">
          <path d="M6 6l12 12M18 6L6 18" />
        </svg>
      </button>
    </li>
  );
};
