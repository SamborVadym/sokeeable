import type { ReactNode } from 'react';
import type { MascotMood } from '../types/mascot';

export const INK = '#1e293b';
const round = { stroke: INK, fill: 'none', strokeLinecap: 'round', strokeWidth: 3 } as const;

/** Round eyes with a light dot, moved (thinking looks up) or a little flatter (encouraging). */
const Eyes = ({ dx = 0, dy = 0, ry = 5 }: { dx?: number; dy?: number; ry?: number }) => (
  <>
    {[-12, 12].map((x) => (
      <g key={x}>
        <ellipse cx={x + dx} cy={-3 + dy} rx={4} ry={ry} fill={INK} />
        <circle cx={x + dx + 1.5} cy={-5 + dy} r={1.4} fill="#ffffff" />
      </g>
    ))}
  </>
);

const Cheeks = ({ opacity }: { opacity: number }) => (
  <>
    <circle cx={-20} cy={7} r={4} fill="#ea580c" opacity={opacity} />
    <circle cx={20} cy={7} r={4} fill="#ea580c" opacity={opacity} />
  </>
);

const Sparkle = ({ x, y, r, fill }: { x: number; y: number; r: number; fill: string }) => (
  <path
    className="mascot-sparkle"
    d={`M${x} ${y - r}Q${x} ${y} ${x + r} ${y}Q${x} ${y} ${x} ${y + r}Q${x} ${y} ${x - r} ${y}Q${x} ${y} ${x} ${y - r}Z`}
    fill={fill}
  />
);

/** The face, drawn around the middle of the head; `drop` moves the mouth down under an animal's nose or beak. */
export const Face = ({ mood, drop = 0 }: { mood: MascotMood; drop?: number }) => {
  const mouth = (shape: ReactNode) => (drop ? <g transform={`translate(0 ${drop})`}>{shape}</g> : shape);
  switch (mood) {
    case 'happy':
      return (
        <>
          <path d="M-17 -1Q-12 -9 -7 -1M7 -1Q12 -9 17 -1" {...round} strokeWidth={3.2} />
          {mouth(
            <>
              <path d="M-9 5Q0 20 9 5Z" fill={INK} stroke={INK} strokeWidth={2} strokeLinejoin="round" />
              <path d="M-4.5 11.5Q0 9 4.5 11.5Q0 15.5 -4.5 11.5Z" fill="#fb7185" />
            </>,
          )}
          <Cheeks opacity={0.42} />
        </>
      );
    case 'encourage':
      return (
        <>
          <Eyes ry={4.6} />
          <path d="M-18 -11L-8 -14M8 -14L18 -11" {...round} strokeWidth={2.6} />
          {mouth(<path d="M-6 8Q0 13 6 8" {...round} />)}
          <Cheeks opacity={0.35} />
        </>
      );
    case 'thinking':
      return (
        <>
          <Eyes dx={2.5} dy={-2.5} ry={4.8} />
          <path d="M8 -15Q13 -19 18 -15" {...round} strokeWidth={2.6} />
          {mouth(<path d="M-5 10Q1 8 6 9" {...round} />)}
          <Cheeks opacity={0.21} />
        </>
      );
    default:
      return (
        <>
          <Eyes />
          {mouth(<path d="M-7 8Q0 14 7 8" {...round} />)}
          <Cheeks opacity={0.28} />
        </>
      );
  }
};

/** What floats beside the helper: sparkles for a win, a heart for encouragement, thought dots while thinking. */
export const Extras = ({ mood }: { mood: MascotMood }) => {
  switch (mood) {
    case 'happy':
      return (
        <>
          <Sparkle x={12} y={14} r={8} fill="#fbbf24" />
          <Sparkle x={108} y={12} r={6} fill="#fb7185" />
          <Sparkle x={110} y={52} r={5} fill="#38bdf8" />
        </>
      );
    case 'encourage':
      return <path d="M106 30C96 22 98 12 106 17C114 12 116 22 106 30Z" fill="#fb7185" />;
    case 'thinking':
      return (
        <g className="mascot-dots" fill="#94a3b8">
          <circle cx={102} cy={26} r={2.5} />
          <circle cx={109} cy={17} r={3.5} />
          <circle cx={114} cy={6} r={4.5} />
        </g>
      );
    default:
      return null;
  }
};
