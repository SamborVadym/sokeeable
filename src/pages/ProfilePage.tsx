import { Navigate } from 'react-router';
import { BackButton } from '../components/BackButton';
import { AccountSection } from '../components/profile/AccountSection';
import { AchievementsSection } from '../components/profile/AchievementsSection';
import { DataSection } from '../components/profile/DataSection';
import { DuelsSection } from '../components/profile/DuelsSection';
import { LeagueSection } from '../components/profile/LeagueSection';
import { IdentitySection } from '../components/profile/IdentitySection';
import { LearningSection } from '../components/profile/LearningSection';
import { NotificationsSection } from '../components/profile/NotificationsSection';
import { PhotoSection } from '../components/profile/PhotoSection';
import { RoleSection } from '../components/profile/RoleSection';
import { StatsSection } from '../components/profile/StatsSection';
import { GrammarSection } from '../components/profile/GrammarSection';
import { SentenceSection } from '../components/profile/SentenceSection';
import { TrapsSection } from '../components/profile/TrapsSection';
import { useAccount } from '../hooks/useAuth';
import { useDocumentTitle } from '../hooks/useDocumentTitle';
import { useI18n } from '../hooks/useI18n';
import { usePushConfig } from '../hooks/usePushConfig';
import { useSupabase } from '../hooks/useSupabase';
import { useAppStore } from '../store/appStore';
import { NARROW_PAGE } from '../utils/pageWidth';

/** Everything about the signed-in person in one place, one section per topic. */
export const ProfilePage = () => {
  const { t } = useI18n();
  useDocumentTitle(t('profile.title'));
  const client = useSupabase();
  const { status, account } = useAccount();
  const profileLoaded = useAppStore((state) => state.profile.loaded);
  const push = usePushConfig();
  const heading = <h1 className="text-3xl font-extrabold text-slate-100">{t('profile.title')}</h1>;
  if (!client) {
    return (
      <div className={`${NARROW_PAGE} flex flex-col items-start gap-4 py-10`}>
        <BackButton />
        {heading}
        <p className="text-slate-300">{t('profile.unavailable')}</p>
      </div>
    );
  }
  if (status === 'loading') {
    return (
      <div className={`${NARROW_PAGE} flex flex-col items-start gap-4 py-10`}>
        <BackButton />
        {heading}
      </div>
    );
  }
  // Only for signed-in people: anyone else goes to the home page (where "Sign in" is in the header).
  if (status !== 'signedIn' || !account) return <Navigate to="/" replace />;
  return (
    <div className={`${NARROW_PAGE} flex flex-col gap-5 py-6`}>
      <BackButton />
      {heading}
      <PhotoSection />
      {/* The form starts from the saved values, so it waits until the profile has been read. */}
      {profileLoaded && <IdentitySection />}
      <StatsSection />
      <AchievementsSection />
      <DuelsSection />
      <TrapsSection />
      <GrammarSection />
      <SentenceSection />
      <LeagueSection />
      <LearningSection />
      {profileLoaded && push && <NotificationsSection client={client} account={account} config={push} />}
      {profileLoaded && <RoleSection />}
      <AccountSection client={client} account={account} />
      {profileLoaded && <DataSection client={client} account={account} />}
    </div>
  );
};
