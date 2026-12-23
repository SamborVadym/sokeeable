import { GamesSection } from '../components/GamesSection';
import { Hero } from '../components/Hero';
import { DuelsCard } from '../components/DuelsCard';
import { IncomingDuelsCard } from '../components/IncomingDuelsCard';
import { LeagueCard } from '../components/LeagueCard';
import { DailyBoardCard } from '../components/stats/DailyBoardCard';
import { HomeStats } from '../components/home/HomeStats';
import { useDocumentTitle } from '../hooks/useDocumentTitle';

export const HomePage = () => {
  useDocumentTitle();
  return (
  <>
    <Hero />
    <IncomingDuelsCard />
    <HomeStats />
    <DailyBoardCard limit={3} id="home" />
    <LeagueCard id="home" />
    <DuelsCard />
    <GamesSection />
  </>
  );
};
