import { usePushNotifications } from '../../hooks/usePushNotifications';
import { useI18n } from '../../hooks/useI18n';
import type { Account } from '../../types/auth';
import type { PushConfig, PushDevice } from '../../types/push';
import type { SupabaseClient } from '../../types/supabase';
import { Alert } from '../Alert';
import { Button } from '../Button';
import { ProfileSection } from './ProfileSection';

type Props = { client: SupabaseClient; account: Account; config: PushConfig; device?: PushDevice };

/** Push notifications: on or off for this device, and which kinds the account wants. */
export const NotificationsSection = ({ client, account, config, device }: Props) => {
  const { t } = useI18n();
  const push = usePushNotifications(client, account, config, device);
  return (
    <ProfileSection title={t('notifications.title')}>
      <div className="flex flex-col items-start gap-4">
        <p className="text-slate-300">{t('notifications.intro')}</p>
        {push.support === 'homeScreen' && <p className="text-slate-300">{t('notifications.homeScreen')}</p>}
        {push.support === 'unsupported' && <p className="text-slate-400">{t('notifications.unsupported')}</p>}
        {push.status === 'blocked' && <p className="text-slate-300">{t('notifications.blocked')}</p>}
        {push.status === 'off' && push.support === 'ready' && (
          <Button variant="primary" disabled={push.busy} onClick={() => void push.turnOn()}>
            {t('notifications.turnOn')}
          </Button>
        )}
        {push.status === 'on' && (
          <>
            <output className="text-emerald-400">{t('notifications.on')}</output>
            <Button variant="quiet" disabled={push.busy} onClick={() => void push.turnOff()}>
              {t('notifications.turnOff')}
            </Button>
          </>
        )}
        <fieldset className="flex flex-col gap-2">
          <legend className="mb-1 font-bold">{t('notifications.kinds')}</legend>
          <label className="flex items-start gap-3">
            <input type="checkbox" checked={push.kinds.duels} disabled={push.busy} onChange={() => void push.toggleKind('duels')} className="mt-1 h-4 w-4" />
            <span>{t('notifications.duels')}</span>
          </label>
          <label className="flex items-start gap-3">
            <input type="checkbox" checked={push.kinds.streak} disabled={push.busy} onChange={() => void push.toggleKind('streak')} className="mt-1 h-4 w-4" />
            <span>{t('notifications.streak')}</span>
          </label>
          <span className="text-sm text-slate-400">{t('notifications.kindsHint')}</span>
        </fieldset>
        {push.failed && <Alert className="text-sm">{t('notifications.failed')}</Alert>}
      </div>
    </ProfileSection>
  );
};
