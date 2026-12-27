import { create } from 'zustand';
import { persist, type PersistStorage } from 'zustand/middleware';
import type { RoundProgress } from '../types/rewards';
import type { TrailEntry } from '../types/pageTrail';
import type { AchievementProgress, AvatarFrameId } from '../types/achievements';
import type { HelperId } from '../types/mascot';
import type { Account, AuthLanding, AuthStatus } from '../types/auth';
import type { DuelAlerts, SeenDuelAlerts } from '../types/duelAlerts';
import type { DuelGame } from '../types/duelRecord';
import type { ClassInvite, DuelPing } from '../types/live';
import type { Language } from '../types/i18n';
import type { EnglishLevel } from '../types/learner';
import type { Identity, Preferences } from '../types/profile';
import type { TypingTestRecord, WordBuilderRound } from '../types/results';
import type { GameId } from '../types/game';
import type { Role } from '../types/role';
import type { Settings } from '../types/settings';
import { loadFrame } from '../utils/achievements';
import { loadHelper } from '../utils/helpers';
import { addSeen, firstSeen, loadSeenAlerts, saveSeenAlerts } from '../utils/duelAlerts';
import { moveTrail } from '../utils/pageTrail';
import { loadPinnedGames } from '../utils/pinnedGames';
import { DEFAULT_SETTINGS, loadSettings, saveSettings } from '../utils/settings';

/** How the last write of the settings to the profile went. */
type SaveState = 'saved' | 'failed' | null;

export type OpenDialog = 'signIn' | 'landing' | null;

/** What is known about the signed-in person's profile; `userId` says whose, so another account never sees it. */
export type ProfileState = {
  userId: string | null;
  loaded: boolean;
  avatarPath: string | null;
  identity: Identity;
  /** null = not chosen yet (an account from before roles): the app asks once and counts it as a student meanwhile. */
  role: Role | null;
  /** The account's saved preferences; null = not loaded, or the column isn't there yet (nothing is synced then). */
  preferences: Preferences | null;
  /** Listed on leaderboards (true until the profile says otherwise). */
  showOnLeaderboards: boolean;
  /**
   * The profile was read and has no nickname (an account from before sign-up asked for one, a Google sign-up, or a
   * nickname taken meanwhile): the app asks for one, once per tab. False once one is saved or the person says "later".
   */
  askNickname: boolean;
  saved: SaveState;
};

/**
 * The app-wide state: settings, who is signed in, their profile, and which dialog is open. Only state that several
 * parts of the app share lives here; a game's own state stays in the game. Side effects (Supabase) live in hooks.
 */
export type AppState = {
  settings: Settings;
  auth: { status: AuthStatus; account: Account | null };
  profile: ProfileState;
  dialog: OpenDialog;
  landing: AuthLanding | null;
  /** The signed-in person's Word Builder rounds from the account (newest first); null = signed out or not loaded yet. */
  rounds: WordBuilderRound[] | null;
  /** The signed-in person's Typing Speed Tests from the account (newest first); null = signed out or not loaded yet. */
  tests: TypingTestRecord[] | null;
  /** Goes up when the database may have counted a new result, so the totals are read again. */
  resultsVersion: number;
  /** The signed-in person's achievement counts from the server, and whose they are; null = not read yet. */
  achievements: { userId: string; progress: AchievementProgress } | null;
  /** Goes up when the achievement counts should be read again (the profile was opened). */
  achievementsVersion: number;
  /** The avatar frame the person picked (shown only while their badges unlock it). */
  avatarFrame: AvatarFrameId;
  /** The helper the person picked (shown only while their badges unlock it). */
  helper: HelperId;
  /** The games the person pinned (registry order): they come first on the home page and the Games page. */
  pinnedGames: readonly GameId[];
  /** The signed-in player's duels that want them (invitations, their turn, just decided); null = not read yet. */
  duelAlerts: DuelAlerts | null;
  /** Which of those alerts this tab already showed (saved in sessionStorage); null until the first check. */
  seenAlerts: SeenDuelAlerts | null;
  /** Goes up when the duels should be checked again (one was declined, a turn was played). */
  duelAlertsVersion: number;
  /** A round, test or duel turn is on (its "End game" button shows): nothing pops up over it. */
  roundOn: boolean;
  /** Live signals reach this tab (the connection is up): clocks that read again anyway can slow down. */
  liveOn: boolean;
  /** The last duel the server said changed; null until one does. */
  duelPing: DuelPing | null;
  /** The teacher of a class the player was in started a new game (Play again); null when there is none to show. */
  classInvite: ClassInvite | null;
  /** Where the signed-in player stood when the round began, so its end screen can show what it earned; null = not read. */
  roundStart: RoundProgress | null;
  /** What the last end screen read once its round was counted, and when (ms): the next round starts from it. */
  roundEnd: { progress: RoundProgress; at: number } | null;
  /** The tab's history of pages as far as the app saw it (oldest first), so back links can step back to the page before. */
  pageTrail: readonly TrailEntry[];

  toggleTheme: () => void;
  setLanguage: (language: Language) => void;
  setLevel: (level: EnglishLevel) => void;
  /** Takes over values from elsewhere at once (the profile, after signing in). */
  adoptSettings: (values: Partial<Settings>) => void;
  setAuth: (status: AuthStatus, account: Account | null) => void;
  /** A freshly read profile of `userId`. */
  setProfile: (
    userId: string,
    values: Pick<ProfileState, 'avatarPath' | 'identity'> &
      Partial<Pick<ProfileState, 'role' | 'preferences' | 'showOnLeaderboards' | 'askNickname'>>,
  ) => void;
  setPreferences: (userId: string, preferences: Preferences) => void;
  setShowOnLeaderboards: (userId: string, show: boolean) => void;
  setAvatarPath: (userId: string, path: string | null) => void;
  setIdentity: (userId: string, identity: Identity) => void;
  setRole: (userId: string, role: Role) => void;
  /** "Later" on the nickname question: not asked again in this tab. */
  postponeNickname: () => void;
  setSaved: (saved: SaveState) => void;
  openDialog: (dialog: OpenDialog) => void;
  setLanding: (landing: AuthLanding | null) => void;
  setRounds: (rounds: WordBuilderRound[] | null) => void;
  setTests: (tests: TypingTestRecord[] | null) => void;
  /** A test just finished while signed in: shown at once, before the account is read again. */
  addTest: (test: TypingTestRecord) => void;
  /** A test the database checked: its numbers replace the ones shown at once (same client id), or it is added. */
  replaceTest: (test: TypingTestRecord) => void;
  /** The database may have counted a new result (a test sent later): read the totals again. */
  refreshTotals: () => void;
  /** A round just finished while signed in: shown in the stats at once, before the account is read again. */
  addRound: (round: WordBuilderRound) => void;
  setAchievements: (userId: string, progress: AchievementProgress) => void;
  /** Read the achievement counts again. */
  refreshAchievements: () => void;
  setAvatarFrame: (frame: AvatarFrameId) => void;
  setHelper: (helper: HelperId) => void;
  setPinnedGames: (pinned: readonly GameId[]) => void;
  /** A fresh read of the duels that want the player; the first one in a tab also decides what counts as already shown. */
  setDuelAlerts: (alerts: DuelAlerts) => void;
  /** These alerts were shown (opened or closed): they don't pop up again in this tab. */
  seeDuelAlerts: (keys: readonly string[]) => void;
  /** Check the duels again. */
  refreshDuelAlerts: () => void;
  setRoundOn: (on: boolean) => void;
  setLiveOn: (on: boolean) => void;
  /** The server says a duel changed: its page reads it again, and the duels are checked again. */
  pingDuel: (game: DuelGame, id: string) => void;
  setClassInvite: (invite: ClassInvite | null) => void;
  setRoundStart: (progress: RoundProgress | null) => void;
  setRoundEnd: (end: { progress: RoundProgress; at: number } | null) => void;
  /** A page was opened (pushed, replaced, or reached by Back or Forward): the trail follows. */
  notePage: (entry: TrailEntry, how: string) => void;
};

export const NO_IDENTITY: Identity = { firstName: null, lastName: null, nickname: null };
const NO_PROFILE: ProfileState = {
  userId: null,
  loaded: false,
  avatarPath: null,
  identity: NO_IDENTITY,
  role: null,
  preferences: null,
  showOnLeaderboards: true,
  askNickname: false,
  saved: null,
};

/** Saves only the settings, in the same plain shape as before (`sokeeable:settings`), in sessionStorage. */
const settingsStorage: PersistStorage<Pick<AppState, 'settings'>> = {
  getItem: () => ({ state: { settings: loadSettings() }, version: 0 }),
  setItem: (_name, value) => saveSettings(value.state.settings),
  removeItem: () => saveSettings(DEFAULT_SETTINGS),
};

const forUser = (profile: ProfileState, userId: string): ProfileState =>
  profile.userId === userId ? profile : { ...NO_PROFILE, userId };

export const useAppStore = create<AppState>()(
  persist(
    (set) => ({
      settings: DEFAULT_SETTINGS,
      auth: { status: 'loading', account: null },
      profile: NO_PROFILE,
      dialog: null,
      landing: null,
      rounds: null,
      tests: null,
      resultsVersion: 0,
      achievements: null,
      achievementsVersion: 0,
      avatarFrame: loadFrame(),
      helper: loadHelper(),
      pinnedGames: loadPinnedGames(),
      duelAlerts: null,
      seenAlerts: null,
      duelAlertsVersion: 0,
      roundOn: false,
      liveOn: false,
      duelPing: null,
      classInvite: null,
      roundStart: null,
      roundEnd: null,
      pageTrail: [],

      toggleTheme: () =>
        set(({ settings }) => ({ settings: { ...settings, theme: settings.theme === 'dark' ? 'light' : 'dark' } })),
      setLanguage: (language) => set(({ settings }) => ({ settings: { ...settings, language } })),
      setLevel: (level) => set(({ settings }) => ({ settings: { ...settings, level } })),
      adoptSettings: (values) => set(({ settings }) => ({ settings: { ...settings, ...values } })),
      setAuth: (status, account) =>
        set(({ auth, profile }) => {
          // A token refresh brings the same person again: keep the old objects so nothing re-renders.
          const same = auth.status === status && auth.account?.id === account?.id && auth.account?.email === account?.email;
          if (same) return {};
          return {
            auth: { status, account },
            profile: account?.id === profile.userId ? profile : NO_PROFILE,
            // Another person (or nobody) now: their rounds are not this person's.
            ...(account?.id === auth.account?.id ? {} : { rounds: null, tests: null, duelAlerts: null, seenAlerts: null }),
          };
        }),
      setProfile: (userId, values) => set(({ profile }) => ({ profile: { ...forUser(profile, userId), ...values, loaded: true } })),
      setAvatarPath: (userId, avatarPath) => set(({ profile }) => ({ profile: { ...forUser(profile, userId), avatarPath } })),
      setIdentity: (userId, identity) =>
        set(({ profile }) => {
          const current = forUser(profile, userId);
          return { profile: { ...current, identity, askNickname: current.askNickname && identity.nickname === null } };
        }),
      postponeNickname: () => set(({ profile }) => ({ profile: { ...profile, askNickname: false } })),
      setRole: (userId, role) => set(({ profile }) => ({ profile: { ...forUser(profile, userId), role } })),
      setPreferences: (userId, preferences) => set(({ profile }) => ({ profile: { ...forUser(profile, userId), preferences } })),
      setShowOnLeaderboards: (userId, showOnLeaderboards) =>
        set(({ profile }) => ({ profile: { ...forUser(profile, userId), showOnLeaderboards } })),
      setSaved: (saved) => set(({ profile }) => ({ profile: { ...profile, saved } })),
      openDialog: (dialog) => set({ dialog }),
      setLanding: (landing) => set({ landing, dialog: landing ? 'landing' : null }),
      setRounds: (rounds) => set({ rounds }),
      setTests: (tests) => set({ tests }),
      addTest: (test) =>
        set(({ tests }) =>
          tests === null || tests.some(({ clientId }) => clientId === test.clientId) ? {} : { tests: [test, ...tests] },
        ),
      refreshTotals: () => set(({ resultsVersion }) => ({ resultsVersion: resultsVersion + 1 })),
      replaceTest: (test) =>
        set(({ tests, resultsVersion }) =>
          tests === null
            ? { resultsVersion: resultsVersion + 1 }
            : {
                resultsVersion: resultsVersion + 1, tests: tests.some(({ clientId }) => clientId === test.clientId) ? tests.map((old) => (old.clientId === test.clientId ? test : old)) : [test, ...tests] },
        ),
      addRound: (round) =>
        set(({ rounds }) =>
          rounds === null || rounds.some(({ clientId }) => clientId === round.clientId) ? {} : { rounds: [round, ...rounds] },
        ),
      setAchievements: (userId, progress) => set({ achievements: { userId, progress } }),
      refreshAchievements: () => set(({ achievementsVersion }) => ({ achievementsVersion: achievementsVersion + 1 })),
      setAvatarFrame: (avatarFrame) => set({ avatarFrame }),
      setHelper: (helper) => set({ helper }),
      setPinnedGames: (pinnedGames) => set({ pinnedGames }),
      setDuelAlerts: (alerts) =>
        set(({ seenAlerts }) => {
          if (seenAlerts?.userId === alerts.userId) return { duelAlerts: alerts };
          const seen = { userId: alerts.userId, keys: loadSeenAlerts(alerts.userId) ?? firstSeen(alerts) };
          saveSeenAlerts(seen);
          return { duelAlerts: alerts, seenAlerts: seen };
        }),
      seeDuelAlerts: (keys) =>
        set(({ seenAlerts }) => {
          if (!seenAlerts || keys.every((key) => seenAlerts.keys.includes(key))) return {};
          const seen = { userId: seenAlerts.userId, keys: addSeen(seenAlerts.keys, keys) };
          saveSeenAlerts(seen);
          return { seenAlerts: seen };
        }),
      refreshDuelAlerts: () => set(({ duelAlertsVersion }) => ({ duelAlertsVersion: duelAlertsVersion + 1 })),
      setRoundOn: (roundOn) => set({ roundOn }),
      setLiveOn: (liveOn) => set(({ liveOn: was }) => (was === liveOn ? {} : { liveOn })),
      pingDuel: (game, id) =>
        set(({ duelPing, duelAlertsVersion }) => ({
          duelPing: { game, id, seq: (duelPing?.seq ?? 0) + 1 },
          duelAlertsVersion: duelAlertsVersion + 1,
        })),
      setClassInvite: (classInvite) => set({ classInvite }),
      setRoundStart: (roundStart) => set({ roundStart }),
      setRoundEnd: (roundEnd) => set({ roundEnd }),
      notePage: (entry, how) => set(({ pageTrail }) => ({ pageTrail: moveTrail(pageTrail, entry, how) })),
    }),
    { name: 'sokeeable:settings', storage: settingsStorage, partialize: ({ settings }) => ({ settings }) },
  ),
);
