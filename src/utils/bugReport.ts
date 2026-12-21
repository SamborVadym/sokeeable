import type { MessageKey } from '../types/i18n';
import type { Screenshot } from '../types/bugReport';
import { emailError } from './credentials';

/** The same limits as the database (supabase/migrations/20261221100000_bug_reports.sql). */
export const DESCRIPTION_MIN = 10;
export const DESCRIPTION_MAX = 2000;
export const MAX_SCREENSHOTS = 3;
const PAGE_MAX = 300;
const USER_AGENT_MAX = 400;

/** Screenshots are shrunk to this many px on the longer side before they are sent (enough to read a screen). */
export const SCREENSHOT_MAX_SIDE = 1600;
/** What the file picker accepts; the browser decodes it, then it is sent as WebP or JPEG. */
export const SCREENSHOT_INPUT_TYPES = ['image/png', 'image/jpeg', 'image/webp', 'image/gif'] as const;
/** The original may be large (a phone's full-size screenshot); only the shrunk copy is sent. */
const SCREENSHOT_MAX_INPUT_BYTES = 20 * 1024 * 1024;

/** Why the description can't be sent, or null when it can. */
export const descriptionError = (raw: string): MessageKey | null => {
  const text = raw.trim();
  if (text === '') return 'bugReport.error.descriptionMissing';
  if (text.length < DESCRIPTION_MIN) return 'bugReport.error.descriptionShort';
  return text.length > DESCRIPTION_MAX ? 'bugReport.error.descriptionLong' : null;
};

/** The email for a reply is optional: empty is fine, anything else must be an address. */
export const replyEmailError = (raw: string): MessageKey | null => (raw.trim() === '' ? null : emailError(raw));

/** Why a chosen file can't be a screenshot, or null when it can. */
const screenshotFileError = (file: Pick<File, 'type' | 'size'>): MessageKey | null => {
  if (!SCREENSHOT_INPUT_TYPES.some((type) => type === file.type)) return 'bugReport.error.screenshotType';
  return file.size > SCREENSHOT_MAX_INPUT_BYTES ? 'bugReport.error.screenshotSize' : null;
};

/**
 * Which of the picked files can be added to the ones already chosen: the usable ones, up to the limit, and the
 * message for the first problem (a file that can't be used, or one too many).
 */
export const pickScreenshots = <T extends Pick<File, 'type' | 'size'>>(
  picked: readonly T[],
  alreadyChosen: number,
): { files: T[]; error: MessageKey | null } => {
  const problems = picked.map(screenshotFileError);
  const usable = picked.filter((_file, index) => problems[index] === null);
  const room = Math.max(0, MAX_SCREENSHOTS - alreadyChosen);
  const files = usable.slice(0, room);
  const error = problems.find((problem) => problem !== null) ?? (usable.length > room ? 'bugReport.error.screenshotCount' : null);
  return { files, error };
};

/** Takes one screenshot out of the list. */
export const withoutScreenshot = (screenshots: readonly Screenshot[], id: number): Screenshot[] =>
  screenshots.filter((shot) => shot.id !== id);

/** The size a picture is drawn at to fit inside `maxSide` on its longer side, never larger than it is. */
export const fitInside = (width: number, height: number, maxSide: number): { width: number; height: number } => {
  const scale = Math.min(1, maxSide / Math.max(width, height, 1));
  return { width: Math.max(1, Math.round(width * scale)), height: Math.max(1, Math.round(height * scale)) };
};

/**
 * The page a report is about, from the address "Report a bug" was opened on: a path of the site (no other site's
 * address), at most as long as the database keeps; the home page when it isn't known.
 */
export const reportPage = (from: unknown): string => {
  if (typeof from !== 'string' || !from.startsWith('/') || from.startsWith('//')) return '/';
  return from.slice(0, PAGE_MAX);
};

/** The window size as the database keeps it, like `390x844`. */
export const screenSize = (width: number, height: number): string => {
  const side = (value: number) => Math.min(99_999, Math.max(0, Math.round(value)));
  return `${side(width)}x${side(height)}`;
};

/** The browser's description, cut to what the database keeps. */
export const clipUserAgent = (userAgent: string): string => userAgent.slice(0, USER_AGENT_MAX);

/** Where a screenshot is stored: in the report's folder, numbered from 1, as the storage rule requires. */
export const screenshotPath = (reportId: string, index: number, type: string): string =>
  `${reportId}/${index + 1}.${type === 'image/webp' ? 'webp' : 'jpg'}`;
