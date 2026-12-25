import { UkrainianHelp } from '../../../components/UkrainianHelp';
import { useI18n } from '../hooks/useI18n';
import type { FoundGroup } from '../types/groups';

type Props = { group: FoundGroup; found: boolean };

/** A group in a row of its own: ✓ when the player found it, ✗ when it was shown at the end; what links it and its words. */
export const GroupCard = ({ group, found }: Props) => {
  const { t } = useI18n();
  return (
    <li
      className={`group-card flex flex-col items-center gap-0.5 rounded-xl border px-3 py-2 text-center ${
        found ? 'border-green-400/60 bg-green-400/10' : 'border-slate-600 bg-slate-800'
      }`}
    >
      <p className="font-bold text-slate-100">
        <span aria-hidden="true" className={found ? 'text-green-300' : 'text-rose-300'}>
          {found ? '✓ ' : '✗ '}
        </span>
        <span className="sr-only">{found ? t('group.found') : t('group.missed')}</span>
        <span lang="en">{group.title}</span>
        <UkrainianHelp>
          <span lang="uk" className="font-normal text-slate-400">
            {' · '}
            {group.uk}
          </span>
        </UkrainianHelp>
      </p>
      <p lang="en" className="text-sm font-semibold tracking-wide text-slate-300 uppercase">
        {group.words.join(', ')}
      </p>
    </li>
  );
};
