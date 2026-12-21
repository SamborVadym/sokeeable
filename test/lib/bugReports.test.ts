import { sendBugReport } from '../../src/lib/bugReports';
import type { BugReport } from '../../src/types/bugReport';
import { fakeSupabase } from '../mocks/fakeSupabase';

const REPORT: BugReport = {
  description: 'The timer froze.',
  email: '',
  context: { page: '/word-dice', userAgent: 'UA', screen: '390x844', language: 'uk', theme: 'dark' },
};
const shot = (type: string) => new Blob(['x'], { type });

const answering = (answer: { data?: unknown; error: { message: string } | null } | Error) => {
  const fake = fakeSupabase();
  fake.rpc.mockImplementation(async () => {
    if (answer instanceof Error) throw answer;
    return answer;
  });
  return fake;
};

describe('sendBugReport', () => {
  it('sends the report with the number of screenshots, then each one into its folder', async () => {
    const fake = answering({ data: 'r1', error: null });
    expect(await sendBugReport(fake.client, REPORT, [shot('image/webp'), shot('image/jpeg')])).toBe('sent');
    expect(fake.rpc).toHaveBeenCalledWith('submit_bug_report', {
      p_description: 'The timer froze.',
      p_email: '',
      p_page: '/word-dice',
      p_user_agent: 'UA',
      p_screen: '390x844',
      p_language: 'uk',
      p_theme: 'dark',
      p_screenshots: 2,
    });
    expect(fake.storage.from).toHaveBeenCalledWith('bug-screenshots');
    expect(fake.bucket.upload.mock.calls.map((call: unknown[]) => call[0])).toEqual(['r1/1.webp', 'r1/2.jpg']);
  });

  it('says when a screenshot did not go, but the report did', async () => {
    const fake = answering({ data: 'r1', error: null });
    fake.bucket.upload.mockResolvedValueOnce({ data: null, error: { message: 'denied' } }).mockRejectedValueOnce(new Error('offline'));
    expect(await sendBugReport(fake.client, REPORT, [shot('image/webp'), shot('image/webp')])).toBe('partial');
  });

  it('tells the rate limit apart from other failures', async () => {
    expect(await sendBugReport(answering({ data: null, error: { message: 'too many reports' } }).client, REPORT, [])).toBe('limit');
    expect(await sendBugReport(answering({ data: null, error: { message: 'violates check constraint' } }).client, REPORT, [])).toBe('failed');
    expect(await sendBugReport(answering({ data: 42, error: null }).client, REPORT, [])).toBe('failed');
    expect(await sendBugReport(answering(new Error('offline')).client, REPORT, [])).toBe('failed');
  });
});
