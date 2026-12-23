import type { SupabaseClient } from '../types/supabase';
import { Link } from 'react-router';
import { EMAIL_MAX, PASSWORD_MAX, signInTitleKey } from '../utils/credentials';
import { PasswordHint } from './PasswordHint';
import { useDialog } from '../hooks/useDialog';
import { useI18n } from '../hooks/useI18n';
import { useSignIn } from '../hooks/useSignIn';
import { useLevelTestStep } from '../hooks/useLevelTestStep';
import { LevelTest } from './level-test/LevelTest';
import { CheckEmail } from './CheckEmail';
import { Dialog } from './Dialog';
import { SignUpFields } from './SignUpFields';
import { Button } from './Button';
import { Alert } from './Alert';
import { TextInput } from './Field';

const HINT_ID = 'sign-in-password-hint';
const ERROR_ID = 'sign-in-error';

type Props = { client: SupabaseClient; google: boolean; onClose: () => void };

export const SignInDialog = ({ client, google, onClose }: Props) => {
  const { t } = useI18n();
  const { dialogRef, focusRef, handleCancel } = useDialog<HTMLInputElement>(onClose);
  const form = useSignIn(client, onClose);
  const levelTest = useLevelTestStep<HTMLSelectElement>();
  const signingUp = form.mode === 'signUp';
  const testing = signingUp && levelTest.open;
  const title = testing ? t('levelTest.title') : t(signInTitleKey(Boolean(form.sentTo), signingUp));
  return (
    <Dialog title={title} titleId="sign-in-title" dialogRef={dialogRef} onCancel={handleCancel} onClose={onClose}>
      {testing && (
        <LevelTest
          current={form.details.level}
          onAccept={(level) => {
            form.changeDetail('level', level);
            levelTest.hide();
          }}
          onBack={levelTest.hide}
        />
      )}
      {!testing && form.sentTo && (
        <CheckEmail
          email={form.sentTo}
          busy={form.busy}
          resent={form.resent}
          error={form.error}
          onResend={() => void form.resend()}
          onBack={form.backToSignIn}
        />
      )}
      {!testing && !form.sentTo && (
        <>
          <p className="mb-5 text-slate-300">{t('auth.intro')}</p>
          {google && (
            <>
              <Button
                type="button"
                onClick={() => void form.continueWithGoogle()}
                disabled={form.busy}
                variant="light"
                fullWidth
              >
                <span aria-hidden="true" className="font-extrabold text-sky-400">
                  G
                </span>
                {t('auth.google')}
              </Button>
              <p className="my-4 text-center text-sm text-slate-400">{t('auth.or')}</p>
            </>
          )}
          <form onSubmit={form.submit} noValidate className="flex flex-col gap-3">
            <label className="flex flex-col gap-1 font-bold">
              {t('auth.email')}
              <TextInput
                ref={focusRef}
                type="email"
                required
                maxLength={EMAIL_MAX}
                autoComplete="email"
                aria-invalid={form.errorField === 'email'}
                aria-describedby={form.errorField === 'email' ? ERROR_ID : undefined}
                value={form.email}
                onChange={(event) => form.setEmail(event.target.value)}
              />
            </label>
            <label className="flex flex-col gap-1 font-bold">
              {t('auth.password')}
              <TextInput
                type="password"
                required
                maxLength={PASSWORD_MAX}
                autoComplete={signingUp ? 'new-password' : 'current-password'}
                aria-invalid={form.errorField === 'password'}
                aria-describedby={
                  [signingUp ? HINT_ID : null, form.errorField === 'password' ? ERROR_ID : null].filter(Boolean).join(' ') || undefined
                }
                value={form.password}
                onChange={(event) => form.setPassword(event.target.value)}
              />
            </label>
            {signingUp && <PasswordHint id={HINT_ID} strength={form.strength} />}
            {signingUp && (
              <SignUpFields
                fields={form.details}
                onChange={form.changeDetail}
                errorField={form.errorField}
                errorId={ERROR_ID}
                disabled={form.busy}
                onTakeTest={levelTest.show}
                levelRef={levelTest.returnRef}
              />
            )}
            {form.error && (
              <Alert id={ERROR_ID}>
                {t(form.error)}
              </Alert>
            )}
            {form.canResend && (
              <Button variant="link" onClick={() => void form.resend()} disabled={form.busy} className="mx-auto">
                {t('auth.sent.resend')}
              </Button>
            )}
            <Button
              type="submit"
              disabled={form.busy}
              className="mt-1"
            >
              {signingUp ? t('auth.submit.signUp') : t('auth.submit.signIn')}
            </Button>
            {signingUp && (
              <p className="text-sm text-slate-400">
                {t('privacy.signUp')}{' '}
                <Link to="/privacy" onClick={onClose} className="text-amber-300 underline-offset-4 hover:underline">
                  {t('privacy.more')}
                </Link>
              </p>
            )}
          </form>
          <div className="mt-4 flex">
            <Button variant="link" onClick={form.switchMode} className="mx-auto">
              {signingUp ? t('auth.switch.toSignIn') : t('auth.switch.toSignUp')}
            </Button>
          </div>
        </>
      )}
    </Dialog>
  );
};
