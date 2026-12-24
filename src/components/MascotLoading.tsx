import { Mascot } from './Mascot';

type Props = {
  text: string;
  /**
   * `block` (default): Kee beside the text, for a part of a page that is still loading (a board, a list, a card).
   * `page`: a big Kee above the text, centred in the page, while a whole page or game downloads.
   */
  size?: 'block' | 'page';
};

/** What shows while something loads: Kee thinking, with the text. A polite live region, so screen readers hear it. */
export const MascotLoading = ({ text, size = 'block' }: Props) =>
  size === 'page' ? (
    <output className="flex min-h-[50dvh] w-full flex-1 flex-col items-center justify-center gap-4 py-10 text-center text-lg font-semibold text-slate-300">
      <Mascot mood="thinking" size={128} className="kee-bob" />
      {text}
    </output>
  ) : (
    <output className="flex items-center gap-3 text-slate-400">
      <Mascot mood="thinking" size={48} />
      {text}
    </output>
  );
