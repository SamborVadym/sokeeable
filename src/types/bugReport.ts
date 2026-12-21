import type { Language } from './i18n';
import type { Theme } from './settings';

/** What the app adds to every bug report by itself. */
type BugReportContext = {
  /** The page the report is about (where "Report a bug" was opened), as a path of the site. */
  page: string;
  userAgent: string;
  /** The window size, like `390x844`. */
  screen: string;
  language: Language;
  theme: Theme;
};

/** A report as it is sent: what the player typed (trimmed) and the context. */
export type BugReport = { description: string; email: string; context: BugReportContext };

/** A screenshot chosen for the report, already shrunk. `id` keeps it apart from the others while the list changes. */
export type Screenshot = { id: number; name: string; blob: Blob };

/**
 * How sending ended: `sent` with every screenshot, `partial` when the report went but a screenshot didn't, `limit` when
 * too many reports were sent lately, `failed` when nothing went.
 */
export type BugReportOutcome = 'sent' | 'partial' | 'limit' | 'failed';

/** The form's fields that can have an error message. */
export type BugReportField = 'description' | 'email' | 'screenshots';
