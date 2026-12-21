import type { SupabaseClient } from '@supabase/supabase-js';
import type { BugReport, BugReportOutcome } from '../types/bugReport';
import { screenshotPath } from '../utils/bugReport';

const BUCKET = 'bug-screenshots';

/** The report's new id, `limit` when the database refuses more reports for now, or null when it didn't go. */
const submit = async (client: SupabaseClient, report: BugReport, screenshots: number): Promise<string | 'limit' | null> => {
  const { context } = report;
  try {
    const { data, error } = await client.rpc('submit_bug_report', {
      p_description: report.description,
      p_email: report.email,
      p_page: context.page,
      p_user_agent: context.userAgent,
      p_screen: context.screen,
      p_language: context.language,
      p_theme: context.theme,
      p_screenshots: screenshots,
    });
    if (error) return error.message.includes('too many reports') ? 'limit' : null;
    return typeof data === 'string' ? data : null;
  } catch {
    return null;
  }
};

/** Uploads one screenshot into the report's folder; reports whether it worked. */
const upload = async (client: SupabaseClient, reportId: string, index: number, blob: Blob): Promise<boolean> => {
  try {
    const { error } = await client.storage
      .from(BUCKET)
      .upload(screenshotPath(reportId, index, blob.type), blob, { contentType: blob.type, upsert: false });
    return !error;
  } catch {
    return false;
  }
};

/** Sends the report, then its screenshots one by one (the storage rule lets in only as many as were announced). */
export const sendBugReport = async (client: SupabaseClient, report: BugReport, screenshots: readonly Blob[]): Promise<BugReportOutcome> => {
  const id = await submit(client, report, screenshots.length);
  if (id === null) return 'failed';
  if (id === 'limit') return 'limit';
  let allSent = true;
  for (const [index, blob] of screenshots.entries()) {
    // One at a time, in order: each upload is checked against the count of files already in the folder.
    if (!(await upload(client, id, index, blob))) allSent = false;
  }
  return allSent ? 'sent' : 'partial';
};
