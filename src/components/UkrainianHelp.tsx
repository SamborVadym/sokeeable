import type { ReactNode } from 'react';
import { useSignedOut } from '../hooks/usePlayLevel';

type Props = { children: ReactNode };

/** A Ukrainian translation next to English words: left out for signed-out visitors, who see everything in English (Vadym). */
export const UkrainianHelp = ({ children }: Props) => (useSignedOut() ? null : children);
