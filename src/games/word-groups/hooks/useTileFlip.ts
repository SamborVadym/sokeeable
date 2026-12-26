import { useLayoutEffect, useRef } from 'react';
import { motionAllowed } from '../../../utils/motion';
import { tileShift } from '../utils/flip';
import { GATHER_MS } from '../utils/round';

/**
 * Slides the board's tiles to their new places whenever the words change order or leave (a found group gathering in
 * the top row, the tiles around it, a shuffle), instead of jumping. Each tile has `data-word`. Nothing moves with
 * reduced motion, or where the browser can't animate.
 */
export const useTileFlip = (words: readonly string[]) => {
  const board = useRef<HTMLFieldSetElement>(null);
  const places = useRef(new Map<string, DOMRect>());

  useLayoutEffect(() => {
    const byWord = new Map([...(board.current?.querySelectorAll<HTMLElement>('[data-word]') ?? [])].map((tile) => [tile.dataset.word, tile]));
    const tiles = words.flatMap((word) => {
      const tile = byWord.get(word);
      return tile ? [{ word, tile, place: tile.getBoundingClientRect() }] : [];
    });
    const next = new Map(tiles.map(({ word, place }) => [word, place]));
    if (motionAllowed()) {
      for (const { word, tile, place } of tiles) {
        const shift = tileShift(places.current.get(word), place);
        if (shift && typeof tile.animate === 'function') {
          tile.animate([{ transform: `translate(${shift.x}px, ${shift.y}px)` }, { transform: 'none' }], {
            duration: GATHER_MS,
            easing: 'cubic-bezier(0.45, 0, 0.25, 1)',
          });
        }
      }
    }
    places.current = next;
  }, [words]);

  return board;
};
