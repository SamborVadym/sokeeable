import type { HelperId, MascotMood } from '../types/mascot';
import { Face, INK } from './MascotFace';

type Body = { mood: MascotMood };
type Paint = { fill: string; stroke: string };

const line = { strokeWidth: 2.5, strokeLinejoin: 'round' } as const;

/** Kee's speech-bubble tail, which every helper keeps, so they all look like they talk to the player. */
const Tail = ({ fill, stroke, top = 86 }: Paint & { top?: number }) => (
  <>
    <path d={`M38 ${top - 2}L30 106L58 ${top}Z`} fill={fill} stroke={stroke} {...line} />
    <path d={`M36 ${top}L56 ${top}`} stroke={fill} strokeWidth={4} />
  </>
);

/** The round head the face sits on (a little smaller for the lion's mane and the turtle's shell). */
const Head = ({
  fill,
  stroke,
  x = 18,
  y = 30,
  width = 84,
  height = 60,
}: Paint & { x?: number; y?: number; width?: number; height?: number }) => (
  <rect x={x} y={y} width={width} height={height} rx={height / 2} fill={fill} stroke={stroke} strokeWidth={2.5} />
);

/** A shape and its mirror image on the other side of the face. */
const Pair = ({ d, ...props }: { d: string } & Record<string, string | number>) => (
  <>
    <path d={d} {...props} />
    <path d={d} transform="translate(120 0) scale(-1 1)" {...props} />
  </>
);

const Cat = ({ mood }: Body) => (
  <>
    <Pair d="M22 50L25 14L52 34Z" fill="#b8c4d6" stroke="#475569" {...line} />
    <Pair d="M28 38L29 23L43 33Z" fill="#fda4af" />
    <Tail fill="#b8c4d6" stroke="#475569" />
    <Head fill="#b8c4d6" stroke="#475569" />
    <path d="M53 34L55 42M60 33L60 42M67 34L65 42" stroke="#64748b" strokeWidth={2.5} strokeLinecap="round" />
    <g transform="translate(60 58)">
      <path d="M-3.5 2.5L3.5 2.5L0 6.5Z" fill="#fb7185" />
      <Face mood={mood} drop={4} />
      <path d="M-26 6L-40 3M-26 10L-40 12M26 6L40 3M26 10L40 12" stroke="#475569" strokeWidth={1.8} strokeLinecap="round" />
    </g>
  </>
);

const Bunny = ({ mood }: Body) => (
  <>
    <Pair d="M35 40Q25 6 36 3Q47 5 47 38Z" fill="#f8fafc" stroke="#94a3b8" {...line} />
    <Pair d="M38 34Q32 12 37 9Q42 11 43 34Z" fill="#fecdd3" />
    <Tail fill="#f8fafc" stroke="#94a3b8" />
    <Head fill="#f8fafc" stroke="#94a3b8" />
    <g transform="translate(60 58)">
      <path d="M-3.5 2.5L3.5 2.5L0 6Z" fill="#fb7185" />
      <Face mood={mood} drop={5} />
    </g>
  </>
);

const Beagle = ({ mood }: Body) => (
  <>
    <Tail fill="#e7b47c" stroke="#8a5a2b" />
    <Head fill="#e7b47c" stroke="#8a5a2b" />
    <path d="M55 33Q60 31 65 33L64 50Q77 55 77 68Q77 85 60 85Q43 85 43 68Q43 55 56 50Z" fill="#fff8ee" />
    <Pair d="M28 34Q10 38 11 64Q12 82 26 78Q34 62 34 38Z" fill="#7c4a1e" stroke="#5b3413" {...line} />
    <g transform="translate(60 58)">
      <ellipse cx={0} cy={5} rx={5.5} ry={3.8} fill={INK} />
      <circle cx={-1.5} cy={3.8} r={1.2} fill="#ffffff" />
      <Face mood={mood} drop={6} />
    </g>
  </>
);

const Owl = ({ mood }: Body) => (
  <>
    <Pair d="M26 46L22 14L48 32Z" fill="#b08968" stroke="#6b4f36" {...line} />
    <Tail fill="#b08968" stroke="#6b4f36" />
    <Head fill="#b08968" stroke="#6b4f36" />
    <path d="M50 82Q53 85 56 82M64 82Q67 85 70 82M57 78Q60 81 63 78" stroke="#6b4f36" strokeWidth={2} fill="none" strokeLinecap="round" />
    <g transform="translate(60 58)">
      <circle cx={-12} cy={-3} r={11.5} fill="#f5e6d3" />
      <circle cx={12} cy={-3} r={11.5} fill="#f5e6d3" />
      <path d="M-4.5 4L4.5 4L0 11Z" fill="#f59e0b" stroke="#b45309" strokeWidth={1.5} strokeLinejoin="round" />
      <Face mood={mood} drop={8} />
    </g>
  </>
);

const Fox = ({ mood }: Body) => (
  <>
    <Pair d="M22 50L24 12L51 33Z" fill="#f97316" stroke="#9a3412" {...line} />
    <Pair d="M23.4 21L24 12L32.5 18.5Z" fill="#431407" />
    <Pair d="M29 38L28.5 25L41 33Z" fill="#fed7aa" />
    <Tail fill="#fff7ed" stroke="#9a3412" />
    <Head fill="#f97316" stroke="#9a3412" />
    <path d="M18.1 62Q40 60 60 72Q80 60 101.9 62A30 30 0 0 1 72 90L48 90A30 30 0 0 1 18.1 62Z" fill="#fff7ed" />
    <Head fill="none" stroke="#9a3412" />
    <path d="M36 86L56 86" stroke="#fff7ed" strokeWidth={4} />
    <g transform="translate(60 58)">
      <ellipse cx={0} cy={6} rx={4.5} ry={3.2} fill={INK} />
      <Face mood={mood} drop={8} />
    </g>
  </>
);

/** The mane's curls, round the head. */
const MANE = Array.from({ length: 14 }, (_, i) => {
  const angle = (i / 14) * Math.PI * 2;
  return { x: Math.round((60 + 40 * Math.cos(angle)) * 10) / 10, y: Math.round((60 + 40 * Math.sin(angle)) * 10) / 10 };
});

const Lion = ({ mood }: Body) => (
  <>
    {MANE.map(({ x, y }) => (
      <circle key={`${x} ${y}`} cx={x} cy={y} r={11} fill="#c2410c" stroke="#7c2d12" strokeWidth={2} />
    ))}
    <circle cx={60} cy={60} r={41} fill="#c2410c" />
    {[34, 86].map((x) => (
      <circle key={x} cx={x} cy={36} r={8} fill="#fde68a" stroke="#b45309" strokeWidth={2.5} />
    ))}
    <Tail fill="#fde68a" stroke="#b45309" top={88} />
    <Head fill="#fde68a" stroke="#b45309" x={24} y={34} width={72} height={56} />
    <path d="M36 88L56 88" stroke="#fde68a" strokeWidth={4} />
    <g transform="translate(60 60)">
      <path d="M-5 2L5 2Q5 6 0 7Q-5 6 -5 2Z" fill="#7c2d12" />
      <Face mood={mood} drop={6} />
    </g>
  </>
);

const Turtle = ({ mood }: Body) => (
  <>
    <path d="M12 62Q12 8 60 8Q108 8 108 62Z" fill="#65a30d" stroke="#3f6212" {...line} />
    <path
      d="M38 12L46 28L74 28L82 12M46 28L36 48M74 28L84 48"
      stroke="#3f6212"
      strokeWidth={2.5}
      fill="none"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <Tail fill="#bbf7d0" stroke="#15803d" top={88} />
    <Head fill="#bbf7d0" stroke="#15803d" x={22} y={36} width={76} height={54} />
    <path d="M36 88L56 88" stroke="#bbf7d0" strokeWidth={4} />
    <g transform="translate(60 62)">
      <Face mood={mood} />
    </g>
  </>
);

/** Kee's animal friends, drawn the same way as Kee (a round head, the same face and moods, the bubble's tail). */
export const ANIMALS: Readonly<Record<Exclude<HelperId, 'kee'>, (props: Body) => React.JSX.Element>> = {
  cat: Cat,
  bunny: Bunny,
  beagle: Beagle,
  owl: Owl,
  fox: Fox,
  lion: Lion,
  turtle: Turtle,
};
