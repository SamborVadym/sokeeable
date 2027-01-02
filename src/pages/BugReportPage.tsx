import { Alert } from '../components/Alert';
import { BackButton } from '../components/BackButton';
import { Button, ButtonLink } from '../components/Button';
import { TextArea, TextInput } from '../components/Field';
import { ScreenshotThumb } from '../components/report/ScreenshotThumb';
import { useBugReport } from '../hooks/useBugReport';
import { useDocumentTitle } from '../hooks/useDocumentTitle';
import { useI18n } from '../hooks/useI18n';
import { DESCRIPTION_MAX, DESCRIPTION_MIN, MAX_SCREENSHOTS, SCREENSHOT_INPUT_TYPES } from '../utils/bugReport';
import { cardClass } from '../utils/cardClass';
import { EMAIL_MAX } from '../utils/credentials';
import { NARROW_PAGE } from '../utils/pageWidth';

const DESCRIPTION_ERROR = 'report-description-error';
const DESCRIPTION_HINT = 'report-description-hint';
const EMAIL_ERROR = 'report-email-error';
const EMAIL_HINT = 'report-email-hint';
const SCREENSHOTS_ERROR = 'report-screenshots-error';
const SCREENSHOTS_HINT = 'report-screenshots-hint';
const SCREENSHOTS_LABEL = 'report-screenshots-label';

const describedBy = (...ids: Array<string | false>) => ids.filter(Boolean).join(' ') || undefined;

/** "Report a bug": what went wrong, an email for a reply and up to three screenshots; the page and browser go along. */
export const BugReportPage = () => {
  const { t } = useI18n();
  useDocumentTitle(t('bugReport.title'));
  const report = useBugReport();

  if (report.outcome) {
    return (
      <section className={`${NARROW_PAGE} flex flex-col gap-4 py-8 *:max-w-2xl`} aria-live="polite">
        <h1 className="text-3xl font-extrabold text-slate-100">{t('bugReport.sent.title')}</h1>
        <p className="text-slate-300">{t(report.outcome === 'sent' ? 'bugReport.sent.text' : 'bugReport.sent.partial')}</p>
        <div className="flex flex-wrap gap-3">
          <Button size="md" onClick={report.reset}>
            {t('bugReport.sent.another')}
          </Button>
          {/* Back to the page the report was about, or home when it came from nowhere on the site. */}
          <ButtonLink to={report.back.to} onClick={report.back.onClick} variant="secondary" size="md">
            {t(report.page === '/' ? 'bugReport.sent.home' : 'bugReport.sent.back')}
          </ButtonLink>
        </div>
      </section>
    );
  }

  const { errors } = report;
  return (
    <article className={`${NARROW_PAGE} flex flex-col gap-6 py-8 *:max-w-2xl`}>
      <BackButton />
      <div className="flex flex-col gap-2">
        <h1 className="text-3xl font-extrabold text-slate-100">{t('bugReport.title')}</h1>
        <p className="text-slate-300">{t('bugReport.intro')}</p>
      </div>
      {!report.available && <p className={`${cardClass('note')} text-slate-300`}>{t('bugReport.unavailable')}</p>}
      {report.available && (
        <form noValidate onSubmit={report.submit} aria-label={t('bugReport.title')} className={`${cardClass()} flex flex-col gap-5`}>
          <div className="flex flex-col gap-1">
            <label htmlFor="report-description" className="font-bold">
              {t('bugReport.description.label')}
            </label>
            <p id={DESCRIPTION_HINT} className="text-sm text-slate-400">
              {t('bugReport.description.hint')}
            </p>
            <TextArea
              id="report-description"
              rows={6}
              maxLength={DESCRIPTION_MAX}
              value={report.description}
              onChange={(event) => report.setDescription(event.target.value)}
              aria-invalid={Boolean(errors.description)}
              aria-describedby={describedBy(DESCRIPTION_HINT, Boolean(errors.description) && DESCRIPTION_ERROR)}
            />
            {errors.description && (
              <Alert id={DESCRIPTION_ERROR} className="text-sm">
                {t(errors.description, { min: DESCRIPTION_MIN, max: DESCRIPTION_MAX })}
              </Alert>
            )}
          </div>

          <div className="flex flex-col gap-1">
            <label htmlFor="report-email" className="font-bold">
              {t('bugReport.email.label')}
            </label>
            <TextInput
              id="report-email"
              type="email"
              autoComplete="email"
              maxLength={EMAIL_MAX}
              value={report.email}
              onChange={(event) => report.setEmail(event.target.value)}
              aria-invalid={Boolean(errors.email)}
              aria-describedby={describedBy(EMAIL_HINT, Boolean(errors.email) && EMAIL_ERROR)}
            />
            <p id={EMAIL_HINT} className="text-sm text-slate-400">
              {t('bugReport.email.hint')}
            </p>
            {errors.email && (
              <Alert id={EMAIL_ERROR} className="text-sm">
                {t(errors.email)}
              </Alert>
            )}
          </div>

          <fieldset
            aria-labelledby={SCREENSHOTS_LABEL}
            aria-describedby={describedBy(SCREENSHOTS_HINT, Boolean(errors.screenshots) && SCREENSHOTS_ERROR)}
            className="flex flex-col gap-3"
          >
            <div className="flex flex-col gap-1">
              <h2 id={SCREENSHOTS_LABEL} className="font-bold">
                {t('bugReport.screenshots.label')}
              </h2>
              <p id={SCREENSHOTS_HINT} className="text-sm text-slate-400">
                {t('bugReport.screenshots.hint', { count: MAX_SCREENSHOTS })}
              </p>
            </div>
            {report.screenshots.length > 0 && (
              <ul className="flex flex-wrap gap-4 pt-2" aria-label={t('bugReport.screenshots.chosen')}>
                {report.screenshots.map((shot) => (
                  <ScreenshotThumb key={shot.id} shot={shot} onRemove={report.remove} />
                ))}
              </ul>
            )}
            <input
              ref={report.fileInput}
              type="file"
              accept={SCREENSHOT_INPUT_TYPES.join(',')}
              multiple
              hidden
              onChange={report.choose}
              data-testid="report-files"
            />
            <Button variant="quiet" size="md" className="self-start" onClick={report.pickFiles} disabled={!report.canAddScreenshot}>
              {report.reading ? t('bugReport.screenshots.reading') : t('bugReport.screenshots.add')}
            </Button>
            {errors.screenshots && (
              <Alert id={SCREENSHOTS_ERROR} className="text-sm">
                {t(errors.screenshots, { count: MAX_SCREENSHOTS })}
              </Alert>
            )}
          </fieldset>

          <p className="text-sm text-slate-400">{t('bugReport.context', { page: report.page })}</p>
          {report.sendError && <Alert className="text-sm">{t(report.sendError)}</Alert>}
          <Button type="submit" size="md" className="self-start" disabled={report.sending || report.reading}>
            {report.sending ? t('bugReport.sending') : t('bugReport.send')}
          </Button>
        </form>
      )}
    </article>
  );
};
