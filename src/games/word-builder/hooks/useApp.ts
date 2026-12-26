import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router';
import { usePlayLevel } from '../../../hooks/usePlayLevel';
import { useSupabase } from '../../../hooks/useSupabase';
import type { Settings } from '../types/settings';
import { useDictionary } from './useDictionary';
import { useCollectionStore } from './useCollection';
import { useSavedWordsStore } from './useSavedWords';
import { usePreference } from '../../../hooks/usePreference';
import { isGameSettings } from '../utils/settings';
import { useDuelId } from './useDuel';
import { useClassId } from '../../../hooks/useClassId';
import { useSettings } from './useSettings';

/** With the database, rounds come one at a time: the whole bundled dictionary is loaded only if the database fails. */
const NO_DICTIONARY = (): Promise<ReadonlySet<string>> => Promise.resolve(new Set<string>());

export type AppPage = 'game' | 'settings' | 'words' | 'review';

/** Top-level state: dictionary, settings (the level comes from Sokeeable), saved words, and which page is open. */
export const useApp = () => {
  const client = useSupabase();
  const dictionary = useDictionary(client ? NO_DICTIONARY : undefined);
  const { settings: own, update } = useSettings();
  // The English level is Sokeeable's (the profile's when signed in), not the game's own: one level for every game.
  const level = usePlayLevel();
  const settings: Settings = { ...own, level };
  // The game's own settings follow the account (not the level: that one is Sokeeable's).
  const { level: _ignored, ...gameSettings } = own;
  usePreference('wordBuilder', gameSettings, isGameSettings, update);
  const updateSettings = ({ level: _level, ...rest }: Partial<Settings>) => {
    if (Object.keys(rest).length > 0) update(rest);
  };
  const savedWords = useSavedWordsStore();
  const collection = useCollectionStore();
  const [params, setParams] = useSearchParams();
  // `?play=review` (the home page's "Review" button) opens the word review at once.
  const [chosenPage, setPage] = useState<AppPage>(() => (params.get('play') === 'review' ? 'review' : 'game'));
  const [playing, setPlaying] = useState(false);
  const askedReview = params.get('play') === 'review';
  useEffect(() => {
    // Dropped once opened, so going back or reloading doesn't open it again.
    if (!askedReview) return;
    setParams(
      (current) => {
        current.delete('play');
        return current;
      },
      { replace: true },
    );
  }, [askedReview, setParams]);
  // A duel has fixed rules (3 minutes, words from 3 letters), so its pages (inviting, waiting, the turn, the result)
  // have no settings (Vadym): the gear is hidden and settings left open elsewhere give way to the duel.
  // A class game has the same fixed rules.
  const classId = useClassId();
  const inDuel = useDuelId() !== null || classId !== null;
  const page = inDuel && chosenPage === 'settings' ? 'game' : chosenPage;

  return {
    dictionary,
    settings,
    savedWords,
    collection,
    updateSettings,
    page,
    playing,
    /** The gear shows everywhere but on a duel's or class game's pages. */
    showSettings: !inDuel,
    onPlayingChange: setPlaying,
    closePage: () => setPage('game'),
    /** The word review of the saved words (from My words, or `?play=review`). */
    openReview: () => setPage('review'),
    /** Leaves the review for a Word Builder round, started at once (the review's end screen). */
    playRound: () => {
      setPage('game');
      setParams((current) => {
        current.set('play', 'round');
        return current;
      });
    },
    /** The bookmark opens "My words", and closes it when it is open. */
    toggleWords: () => setPage((current) => (current === 'words' ? 'game' : 'words')),
    /** The gear opens settings, and closes them when they are open. */
    toggleSettings: () => setPage((current) => (current === 'settings' ? 'game' : 'settings')),
  };
};
