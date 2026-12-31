import type { TimelineShape } from '../types/tense';
import { useI18n } from '../hooks/useI18n';
import { timelineKey } from '../utils/keys';

type Props = { shape: TimelineShape; /** A smaller drawing, for the round. */ compact?: boolean };

const AXIS_Y = 30;
const NOW_X = 180;

/** The marks of each shape, drawn on a line from the past (left) through now to the future (right). */
const Marks = ({ shape }: { shape: TimelineShape }) => {
  switch (shape) {
    case 'habit':
      return (
        <g className="fill-current">
          {[40, 80, 120, 160, 200, 240, 280].map((x) => (
            <circle key={x} cx={x} cy={AXIS_Y} r="5" />
          ))}
        </g>
      );
    case 'now':
      return <rect className="fill-current" x={NOW_X - 32} y={AXIS_Y - 6} width="64" height="12" rx="6" />;
    case 'past-point':
      return <circle className="fill-current" cx="80" cy={AXIS_Y} r="8" />;
    case 'past-bar':
      return (
        <g className="fill-current">
          <rect opacity="0.45" x="40" y={AXIS_Y - 6} width="100" height="12" rx="6" />
          <circle cx="105" cy={AXIS_Y} r="8" />
        </g>
      );
    case 'up-to-now':
      return (
        <g className="fill-current stroke-current">
          <line x1="80" y1={AXIS_Y} x2={NOW_X} y2={AXIS_Y} strokeWidth="4" />
          <circle cx="80" cy={AXIS_Y} r="8" />
          <circle cx={NOW_X} cy={AXIS_Y} r="5" />
        </g>
      );
    case 'up-to-now-bar':
      return <rect className="fill-current" x="70" y={AXIS_Y - 7} width={NOW_X - 70} height="14" rx="7" />;
    case 'decision':
      return (
        <g className="fill-current stroke-current">
          <path d={`M${NOW_X} ${AXIS_Y - 11} L${NOW_X + 5} ${AXIS_Y} L${NOW_X} ${AXIS_Y + 11} L${NOW_X - 5} ${AXIS_Y} Z`} />
          <line x1={NOW_X + 8} y1={AXIS_Y} x2="252" y2={AXIS_Y} strokeWidth="2" strokeDasharray="4 4" />
          <circle cx="260" cy={AXIS_Y} r="8" />
        </g>
      );
    case 'plan':
      return (
        <g className="fill-current stroke-current">
          <circle cx="140" cy={AXIS_Y} r="5" />
          <line x1="140" y1={AXIS_Y} x2="250" y2={AXIS_Y} strokeWidth="4" />
          <circle cx="260" cy={AXIS_Y} r="8" />
        </g>
      );
    case 'arrangement':
      return (
        <g className="fill-current stroke-current">
          <rect x="248" y="4" width="24" height="16" rx="3" fill="none" strokeWidth="2" />
          <line x1="248" y1="9" x2="272" y2="9" strokeWidth="2" />
          <line x1="260" y1="20" x2="260" y2={AXIS_Y - 8} strokeWidth="2" />
          <circle cx="260" cy={AXIS_Y} r="8" />
        </g>
      );
    case 'before-past':
      return (
        <g className="fill-current stroke-current">
          <line x1="60" y1={AXIS_Y} x2="122" y2={AXIS_Y} strokeWidth="2" strokeDasharray="4 4" />
          <circle cx="130" cy={AXIS_Y} r="6" opacity="0.45" />
          <circle cx="60" cy={AXIS_Y} r="8" />
        </g>
      );
  }
};

/**
 * A tense on a timeline: past on the left, now in the middle, the future on the right. It is a picture with a label
 * for screen readers that says the same in words.
 */
export const Timeline = ({ shape, compact = false }: Props) => {
  const { t } = useI18n();
  return (
    <svg
      viewBox="0 0 320 62"
      role="img"
      aria-label={t(timelineKey(shape))}
      className={`block w-full ${compact ? 'max-w-64' : 'max-w-sm'}`}
    >
      <g className="text-slate-500">
        <line x1="10" y1={AXIS_Y} x2="306" y2={AXIS_Y} className="stroke-current" strokeWidth="2" />
        <path d={`M306 ${AXIS_Y - 5} L314 ${AXIS_Y} L306 ${AXIS_Y + 5} Z`} className="fill-current" />
        <line x1={NOW_X} y1={AXIS_Y - 16} x2={NOW_X} y2={AXIS_Y + 16} className="stroke-current" strokeWidth="2" strokeDasharray="3 3" />
      </g>
      <g className="text-red-300">
        <Marks shape={shape} />
      </g>
      <g aria-hidden="true" className="fill-current text-slate-300" fontSize="12" textAnchor="middle">
        <text x="50" y="58">
          {t('timeline.past')}
        </text>
        <text x={NOW_X} y="58">
          {t('timeline.now')}
        </text>
        <text x="280" y="58">
          {t('timeline.future')}
        </text>
      </g>
    </svg>
  );
};
