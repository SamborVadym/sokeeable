import { Button } from '../../../components/Button';
import { HomeButton } from '../../../components/HomeButton';
import { MascotCheer } from '../../../components/MascotCheer';
import { ResultShare } from '../../../components/ResultShare';
import { useCountUp } from '../../../hooks/useCountUp';
import { cardClass } from '../../../utils/cardClass';
import { cheerMood, goodShare } from '../../../utils/mascot';
import { gameShareUrl } from '../../../utils/resultShare';
import type { WordGroupsGame } from '../hooks/useWordGroups';
import { useI18n } from '../hooks/useI18n';
import { countNote, praiseKey, titleKey } from '../utils/results';
import { GroupCard } from './GroupCard';

type Props = { game: WordGroupsGame };

/** The end of a round: the score, mistakes, whether it counts, every group with its words, Play again and Home. */
export const GroupsResults = ({ game }: Props) => {
  const { t } = useI18n();
  const { state } = game;
  const found = state.found.length;
  const shownScore = useCountUp(found);
  const note = countNote({ ended: state.ended, online: game.online, signedIn: game.signedIn, counted: state.counted, points: state.points });
  return (
    <section aria-labelledby="groups-results" className="mx-auto flex w-full max-w-2xl flex-col gap-5">
      <h2 id="groups-results" className="text-2xl font-bold text-slate-100">
        {t(titleKey(state.ended, state.missed.length))}
      </h2>
      <MascotCheer mood={cheerMood(goodShare(found, state.size))} seed={found} />
      <div className={`${cardClass('panel')} flex flex-col gap-1 text-center`}>
        <p data-testid="groups-score" className="text-2xl font-black text-green-300">
          {t('results.score', { found: shownScore, total: state.size })}
        </p>
        <p className="text-slate-300">{t('results.mistakes', { count: state.mistakes })}</p>
        {!state.ended && <p className="text-slate-300">{t(praiseKey(found, state.size, state.mistakes))}</p>}
        {/* Points earned show under Kee (the shared RoundRewards), as in every game; the other notes say why a round didn't count. */}
        {note !== 'results.points' && (
          <p data-testid="groups-note" className="text-sm text-slate-400">
            {t(note, { count: state.points })}
          </p>
        )}
      </div>
      <div className="flex flex-wrap gap-3">
        <Button onClick={game.start}>{t('results.playAgain')}</Button>
        <HomeButton />
      </div>
      {(found > 0 || state.missed.length > 0) && (
        <div className="flex flex-col gap-2">
          <h3 className="font-semibold text-slate-100">{t('results.groups')}</h3>
          <ul className="flex flex-col gap-2">
            {state.found.map((group) => (
              <GroupCard key={group.title} group={group} found />
            ))}
            {state.missed.map((group) => (
              <GroupCard key={group.title} group={group} found={false} />
            ))}
          </ul>
        </div>
      )}
      {!state.ended && (
        <ResultShare
          title={t('share.title')}
          result={found > 0 ? t('share.result', { found, total: state.size }) : null}
          about={t('share.about')}
          challenge={t('share.challenge')}
          url={gameShareUrl('/word-groups')}
        />
      )}
    </section>
  );
};
