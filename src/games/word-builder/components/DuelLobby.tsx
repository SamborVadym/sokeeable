import { MascotLoading } from '../../../components/MascotLoading';
import { Avatar } from '../../../components/Avatar';
import { useDuel } from '../hooks/useDuel';
import { useI18n } from '../hooks/useI18n';
import { useI18n as useShellI18n } from '../../../hooks/useI18n';
import { inviteTools, otherPlayer, personName, waitingKey, winnerPerson } from '../utils/duel';
import { duelDeleteKind } from '../../../utils/duelRecord';
import { DeleteDuelButton } from '../../../components/DeleteDuelButton';
import { HomeButton } from '../../../components/HomeButton';
import { DuelResult } from './DuelResult';
import { DuelInvite } from './DuelInvite';
import { GuestPlay } from '../../../components/GuestPlay';
import { InviteByName } from './InviteByName';
import { Button, ButtonLink } from '../../../components/Button';
import { Alert } from '../../../components/Alert';
import { DuelLimitNotice } from '../../../components/DuelLimitNotice';

const OUTCOME_KEY = {
  me: 'duel.won',
  them: 'duel.lost',
  draw: 'duel.draw',
  creator: 'duel.over',
  opponent: 'duel.over',
  none: 'duel.over',
} as const;

type Props = {
  id: string;
  /** Starts (or resumes) the player's turn. */
  onPlay: (id: string) => void;
  starting: boolean;
  startFailed: boolean;
};


/** A duel's page before and between turns: who challenges whom, the player's turn, waiting, and the outcome. */
export const DuelLobby = ({ id, onPlay, starting, startFailed }: Props) => {
  const { t } = useI18n();
  const { t: tShell } = useShellI18n();
  const lobby = useDuel(id);
  const { duel, stage } = lobby;
  const other = duel ? otherPlayer(duel) : null;
  const otherName = personName(other, t);
  const tools = duel && stage ? inviteTools(duel, stage) : 'none';
  const deleteKind = duel ? duelDeleteKind(duel.status, duel.status === 'done', duel.me !== null) : null;
  const waitingText = t(waitingKey(stage ?? 'done', duel?.invited ?? null), { name: duel?.invited ? personName(duel.invited, t) : otherName });

  return (
    <section aria-labelledby="duel-title" className="flex w-full max-w-md flex-col items-center gap-5 text-center">
      <h2 id="duel-title" className="text-2xl font-bold text-slate-100">
        {t('duel.title')}
      </h2>
      {!lobby.available && <p className="text-slate-400">{t('duel.unavailable')}</p>}
      {lobby.loading && <MascotLoading text={t('duel.loading')} />}
      {lobby.missing && <p className="text-slate-400">{t('duel.missing')}</p>}
      {lobby.failed && (
        <Alert>
          {t('duel.failed')}
        </Alert>
      )}

      {duel && (
        <div className="flex items-center gap-3">
          <Avatar url={lobby.avatarOf(duel.creator.avatar)} name={duel.creator.name ?? ''} className="h-10 w-10 text-sm" />
          <p className="text-slate-200">
            {duel.me === 'creator' ? t('duel.youChallenge') : t('duel.challengesYou', { name: personName(duel.creator, t) })}
          </p>
        </div>
      )}

      {stage === 'signIn' && (
        <>
          <p className="text-slate-300">{t('duel.signInText')}</p>
          <GuestPlay />
          <p className="text-slate-400">{tShell('guest.or')}</p>
          <Button type="button" onClick={lobby.signIn} variant="secondary">
            {t('duel.signIn')}
          </Button>
        </>
      )}
      {stage === 'reserved' && <p className="text-slate-400">{t('duel.reserved')}</p>}
      {stage === 'limit' && duel?.dailyLimit && <DuelLimitNotice limit={duel.dailyLimit} />}
      {stage === 'taken' && <p className="text-slate-400">{t('duel.taken')}</p>}
      {stage === 'expired' && <p className="text-slate-400">{t('duel.expired')}</p>}

      {(stage === 'play' || stage === 'resume') && duel && (
        <>
          <p className="text-slate-300">{t('duel.rules')}</p>
          <Button size="lg" disabled={starting} onClick={() => onPlay(duel.id)}>
            {stage === 'resume' ? t('duel.resume') : t('duel.play')}
          </Button>
          {startFailed && (
            <Alert>
              {t('duel.startFailed')}
            </Alert>
          )}
        </>
      )}

      {(stage === 'waitingJoin' || stage === 'waitingTurn') && duel?.mine && (
        <>
          <p className="text-slate-200" data-testid="duel-waiting">
            {t('duel.yourScore', { count: duel.mine.score ?? 0 })}{' '}
            {waitingText}
          </p>
          <DuelResult duel={duel} avatarOf={lobby.avatarOf} />
          <Button type="button" onClick={lobby.reload}>
            {t('duel.refresh')}
          </Button>
        </>
      )}

      {duel && tools === 'open' && (
        <>
          <InviteByName duel={duel} onInvited={lobby.reload} />
          <DuelInvite duel={duel} />
        </>
      )}
      {duel && tools === 'folded' && (
        <details className="w-full rounded-xl bg-slate-800/60 text-left" data-testid="duel-invite-more">
          <summary className="cursor-pointer p-4 font-semibold text-slate-100">{t('duel.inviteMore')}</summary>
          <div className="flex flex-col gap-3 px-1 pb-1">
            <InviteByName duel={duel} onInvited={lobby.reload} />
            <DuelInvite duel={duel} />
          </div>
        </details>
      )}
      {duel && deleteKind && <DeleteDuelButton game="word-builder" id={duel.id} kind={deleteKind} size="md" />}

      {stage === 'done' && duel && (
        <div className="flex w-full flex-col items-center gap-3" data-testid="duel-outcome">
          <p className="text-3xl font-extrabold text-amber-400">
            {t(OUTCOME_KEY[duel.winner ?? 'none'])}
          </p>
          {duel.me && duel.mine?.turn === 'done' && duel.theirs?.turn === 'done' && (
            <p className="text-lg font-bold text-slate-100" data-testid="duel-score">
              {t('duel.score', { mine: duel.mine.score ?? 0, theirs: duel.theirs.score ?? 0, name: otherName })}
            </p>
          )}
          {duel.me ? (
            <>
              <DuelResult duel={duel} avatarOf={lobby.avatarOf} />
              {lobby.guest && (
                <>
                  <p className="text-slate-300">{tShell('guest.keep')}</p>
                  <Button type="button" onClick={lobby.signIn} variant="secondary">
                    {tShell('guest.signUp')}
                  </Button>
                </>
              )}
            </>
          ) : (
            <>
              {(duel.winner === 'creator' || duel.winner === 'opponent') && (
                <p className="text-slate-200">{t('duel.winnerIs', { name: personName(winnerPerson(duel), t) })}</p>
              )}
              {!lobby.signedIn && (
                <>
                  <p className="text-slate-300">{t('duel.signInResult')}</p>
                  <Button size="lg" onClick={lobby.signIn}>
                    {t('duel.signIn')}
                  </Button>
                </>
              )}
            </>
          )}
          {duel.bigWord && (
            <p className="text-slate-300">
              {t('duel.word')} <strong className="text-amber-400 uppercase">{duel.bigWord}</strong>
            </p>
          )}
        </div>
      )}

      {/* The same way out as every duel page: a round of the game, and Home. */}
      <div className="flex flex-wrap justify-center gap-3">
        <ButtonLink to="/word-builder?play=round" variant={stage === 'done' ? 'primary' : 'secondary'}>
          {t('duel.solo')}
        </ButtonLink>
        <HomeButton />
      </div>
    </section>
  );
};
