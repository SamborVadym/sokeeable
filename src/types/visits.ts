/** What a visit row is: the first page of a tab, a page or game opened, or a game's end screen. */
export type VisitKind = 'visit' | 'page' | 'round';

/** The kind of screen, from its size and pointer (nothing that tells one person from another). */
export type Device = 'phone' | 'tablet' | 'computer';

/** The periods the Visits page offers, in days. */
export type VisitPeriod = 7 | 30 | 90;

/** One UTC day of the statistics. `people`: different people that day (each counted once a day). */
export type VisitDay = { day: string; people: number; visits: number; pages: number; rounds: number };

/** A count by page, game or device, most first. */
export type VisitCount = { key: string; count: number };

/** One hour of the day (on the owner's own clock) and the visits that started in it. */
export type VisitHour = { hour: number; count: number };

/** The owner's statistics for a period (`site_visits`). */
export type VisitReport = {
  days: VisitDay[];
  pages: VisitCount[];
  rounds: VisitCount[];
  entries: VisitCount[];
  devices: VisitCount[];
  shared: number;
  hours: VisitHour[];
};

/** The Visits page: loading, the report, not the owner (or no Supabase), or the report couldn't be read. */
export type VisitsState =
  | { status: 'loading' }
  | { status: 'ready'; report: VisitReport }
  | { status: 'denied' }
  | { status: 'error' };
