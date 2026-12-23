import { useCallback, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import { useLocation } from 'react-router';
import { sendBugReport } from '../lib/bugReports';
import { shrinkImage } from '../lib/image';
import { useAppStore } from '../store/appStore';
import type { BugReportField, BugReportOutcome, Screenshot } from '../types/bugReport';
import type { MessageKey } from '../types/i18n';
import {
  clipUserAgent,
  descriptionError,
  MAX_SCREENSHOTS,
  pickScreenshots,
  replyEmailError,
  reportPage,
  SCREENSHOT_MAX_SIDE,
  screenSize,
  withoutScreenshot,
} from '../utils/bugReport';
import { useSupabase } from './useSupabase';
import { useWayBack } from './usePageTrail';

const SEND_ERRORS: Readonly<Record<'limit' | 'failed', MessageKey>> = {
  limit: 'bugReport.error.limit',
  failed: 'bugReport.error.failed',
};

type Errors = Partial<Record<BugReportField, MessageKey>>;

/**
 * The bug report form: the description, an email for a reply (the account's, to start with), up to three screenshots
 * (shrunk as soon as they are picked), and sending them with the page, browser, window size, language and theme.
 */
export const useBugReport = () => {
  const client = useSupabase();
  const { state } = useLocation();
  const accountEmail = useAppStore((store) => store.auth.account?.email ?? '');
  const language = useAppStore((store) => store.settings.language);
  const theme = useAppStore((store) => store.settings.theme);
  const [description, setDescription] = useState('');
  // null until the player types: then it follows the account's email, which may arrive after the page.
  const [typedEmail, setEmail] = useState<string | null>(null);
  const email = typedEmail ?? accountEmail;
  const [screenshots, setScreenshots] = useState<Screenshot[]>([]);
  const [errors, setErrors] = useState<Errors>({});
  const [reading, setReading] = useState(false);
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState<MessageKey | null>(null);
  const [outcome, setOutcome] = useState<'sent' | 'partial' | null>(null);
  const nextId = useRef(1);
  const fileInput = useRef<HTMLInputElement>(null);
  const page = reportPage((state as { from?: unknown } | null)?.from);
  // After sending: back to the page the report was about (a step back in the history when it is there).
  const back = useWayBack(useCallback((visited: string) => visited === page, [page]), page);

  const setError = (field: BugReportField, error: MessageKey | null) =>
    setErrors((current) => {
      const { [field]: _old, ...rest } = current;
      return error ? { ...rest, [field]: error } : rest;
    });

  const addFiles = async (picked: File[]) => {
    const { files, error } = pickScreenshots(picked, screenshots.length);
    setError('screenshots', error);
    if (files.length === 0) return;
    setReading(true);
    const shrunk = await Promise.all(
      files.map(async (file) => {
        try {
          return { id: nextId.current++, name: file.name, blob: await shrinkImage(file, SCREENSHOT_MAX_SIDE) };
        } catch {
          return null;
        }
      }),
    );
    setReading(false);
    const added = shrunk.filter((shot): shot is Screenshot => shot !== null);
    if (added.length < files.length) setError('screenshots', 'bugReport.error.screenshotRead');
    setScreenshots((current) => [...current, ...added].slice(0, MAX_SCREENSHOTS));
  };

  /** The file input's change: takes the chosen files and empties the input, so the same file can be chosen again. */
  const choose = (event: ChangeEvent<HTMLInputElement>) => {
    const files = [...(event.target.files ?? [])];
    event.target.value = '';
    if (files.length > 0) void addFiles(files);
  };

  const remove = (id: number) => {
    setScreenshots((current) => withoutScreenshot(current, id));
    setError('screenshots', null);
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const found: Errors = {};
    const descriptionProblem = descriptionError(description);
    const emailProblem = replyEmailError(email);
    if (descriptionProblem) found.description = descriptionProblem;
    if (emailProblem) found.email = emailProblem;
    setErrors(found);
    setSendError(null);
    if (!client || descriptionProblem || emailProblem) {
      // Focus the first field to fix, so a screen reader hears its message.
      document.getElementById(descriptionProblem ? 'report-description' : 'report-email')?.focus();
      return;
    }
    setSending(true);
    const result: BugReportOutcome = await sendBugReport(
      client,
      {
        description: description.trim(),
        email: email.trim(),
        context: {
          page,
          userAgent: clipUserAgent(navigator.userAgent),
          screen: screenSize(window.innerWidth, window.innerHeight),
          language,
          theme,
        },
      },
      screenshots.map((shot) => shot.blob),
    );
    setSending(false);
    if (result === 'sent' || result === 'partial') setOutcome(result);
    else setSendError(SEND_ERRORS[result]);
  };

  /** After a report went: an empty form for the next one (the email stays). */
  const reset = () => {
    setDescription('');
    setScreenshots([]);
    setErrors({});
    setOutcome(null);
  };

  return {
    available: client !== null,
    page,
    back,
    description,
    setDescription: (value: string) => {
      setDescription(value);
      setError('description', null);
    },
    email,
    setEmail: (value: string) => {
      setEmail(value);
      setError('email', null);
    },
    screenshots,
    canAddScreenshot: screenshots.length < MAX_SCREENSHOTS && !reading,
    pickFiles: () => fileInput.current?.click(),
    fileInput,
    choose,
    remove,
    reading,
    errors,
    sending,
    sendError,
    outcome,
    submit: (event: FormEvent) => void submit(event),
    reset,
  };
};
