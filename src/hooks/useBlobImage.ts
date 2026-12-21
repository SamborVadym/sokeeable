import { useEffect, useRef } from 'react';

/**
 * Shows a picture that is only in memory: give the returned ref to an `<img>`. The picture's address is made when it
 * is shown and let go when it goes, so memory isn't kept for removed screenshots.
 */
export const useBlobImage = (blob: Blob) => {
  const ref = useRef<HTMLImageElement>(null);
  useEffect(() => {
    const url = URL.createObjectURL(blob);
    if (ref.current) ref.current.src = url;
    return () => URL.revokeObjectURL(url);
  }, [blob]);
  return ref;
};
