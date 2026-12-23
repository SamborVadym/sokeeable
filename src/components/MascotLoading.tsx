import { Mascot } from './Mascot';

/** What shows while a page or a game downloads: Kee thinking, beside the text. */
export const MascotLoading = ({ text }: { text: string }) => (
  <p className="flex items-center gap-3 text-slate-400">
    <Mascot mood="thinking" size={48} />
    {text}
  </p>
);
