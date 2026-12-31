import type { useClassGame } from '../../hooks/useClassGame';
import { useI18n } from '../../hooks/useI18n';
import type { ClassColumns, ClassGame } from '../../types/classGame';
import { cardClass } from '../../utils/cardClass';
import { finishedCount, myPlayer } from '../../utils/classGame';
import { Alert } from '../Alert';
import { Button } from '../Button';
import { DuelShare } from '../DuelShare';
import { GuestPlay } from '../GuestPlay';
import { AwayRule } from '../away/AwayRule';
import { ClassNames } from './ClassNames';
import { ClassTable } from './ClassTable';

type Props = {
  page: ReturnType<typeof useClassGame>;
  game: ClassGame;
  /** The game's name, for the invitation. */
  gameName: string;
  /** The game's names for its two numbers (Word Dice: Points and Words). */
  columns: ClassColumns;
  /** The game's rules for a turn, shown with the Play button. */
  rules: string;
  /** The viewer's turn: the game starts or picks it up. */
  turn: { onPlay: () => void; failed: boolean };
};

/**
 * A class game, the same in every game: the teacher's lobby (the link, who has joined, Start) and live table, a
 * student's wait for the start, their turn's button and wait for the others, joining as a guest, and the table of
 * places for everyone at the end, with the teacher's Play again.
 */
export const ClassPanel = ({ page, game, gameName, columns, rules, turn }: Props) => {
  const { t } = useI18n();
  const { view } = page;
  const teacherName = game.teacher?.name ?? null;
  const mine = myPlayer(game);
  return (
    <div className={`${cardClass('panel')} flex flex-col gap-4`} data-testid="class-panel">
      <div className="flex flex-col gap-1">
        <h2 className="text-xl font-extrabold text-slate-100">{view === 'results' ? t('classGame.resultsTitle') : t('classGame.title')}</h2>
        {teacherName && <p className="text-sm text-slate-400">{t('classGame.by', { name: teacherName })}</p>}
      </div>

      {view === 'teacherLobby' && (
        <>
          <p className="max-w-xl text-slate-300">{t('classGame.teacherLobby')}</p>
          <DuelShare
            url={page.link}
            message={teacherName ? t('classGame.inviteText', { name: teacherName, game: gameName }) : t('classGame.inviteTextAnonymous', { game: gameName })}
            texts={{ title: t('classGame.invite'), linkLabel: t('classGame.linkLabel'), copy: t('classGame.copy'), copied: t('classGame.copied'), copyFailed: t('classGame.copyFailed') }}
          />
          <div className={`${cardClass('note')} flex flex-col gap-2`}>
            <output className="font-semibold text-slate-100">{t('classGame.joined', { count: game.count, max: game.max })}</output>
            {game.players.length === 0 ? (
              <p className="text-sm text-slate-400">{t('classGame.nobodyYet')}</p>
            ) : (
              <ClassNames players={game.players} />
            )}
          </div>
          <div className="flex flex-wrap gap-3">
            <Button type="button" size="lg" disabled={game.count === 0 || page.starting} onClick={page.start}>
              {page.starting ? t('classGame.starting') : t('classGame.start')}
            </Button>
          </div>
          {page.startFailed && <Alert>{t('classGame.startFailed')}</Alert>}
        </>
      )}

      {view === 'teacherPlaying' && (
        <>
          <p className="max-w-xl text-slate-300">{t('classGame.playing')}</p>
          <output className="font-semibold text-slate-100">{t('classGame.finished', { done: finishedCount(game), count: game.count })}</output>
          <ClassTable players={game.players} kind="live" columns={columns} />
        </>
      )}

      {view === 'joinAsGuest' && (
        <div className="flex flex-col items-start gap-3">
          <p className="text-slate-300">{t('classGame.signIn')}</p>
          <GuestPlay />
          <p className="text-slate-400">{t('guest.or')}</p>
          <Button type="button" variant="secondary" onClick={page.signIn}>
            {t('classGame.signInButton')}
          </Button>
        </div>
      )}

      {view === 'waitingStart' && (
        <>
          <output className="max-w-xl text-slate-300">{t('classGame.waitingStart')}</output>
          <div className={`${cardClass('note')} flex flex-col gap-1`}>
            <p className="font-semibold text-slate-100">
              {t('classGame.inClass')}: {game.count}
            </p>
            <ClassNames players={game.players} />
          </div>
        </>
      )}

      {view === 'yourTurn' && (
        <div className="flex flex-col items-start gap-3">
          <output className="text-2xl font-bold text-amber-300">{t('classGame.started')}</output>
          <p className="max-w-xl text-slate-300">{rules}</p>
          <AwayRule kind="class" />
          <Button type="button" size="lg" onClick={turn.onPlay} data-focus-first>
            {mine?.turn === 'playing' ? t('classGame.continue') : t('classGame.play')}
          </Button>
          {turn.failed && <Alert>{t('classGame.turnFailed')}</Alert>}
        </div>
      )}

      {view === 'waitingOthers' && (
        <div className="flex flex-col items-start gap-3">
          <p data-testid="class-waiting" className="text-slate-300">
            {t('classGame.waitingOthers')}
          </p>
          <output className="text-slate-400">{t('classGame.finished', { done: finishedCount(game), count: game.count })}</output>
        </div>
      )}

      {view === 'missed' && <p className="text-slate-300">{t('classGame.missed')}</p>}
      {view === 'tooLate' && <p className="text-slate-300">{t('classGame.tooLate')}</p>}
      {view === 'closed' && <p className="text-slate-300">{t('classGame.closed')}</p>}
      {view === 'expired' && <p className="text-slate-300">{t('classGame.expired')}</p>}

      {view === 'results' && <ClassTable players={game.players} kind="results" columns={columns} />}

      {view === 'results' && game.me === 'teacher' && (
        <div className="flex flex-col items-start gap-3">
          <p className="max-w-xl text-slate-300">{t('classGame.playAgainNote')}</p>
          <Button type="button" disabled={page.replaying} onClick={page.replay}>
            {page.replaying ? t('classGame.replaying') : t('classGame.playAgain')}
          </Button>
          {page.replayFailed && <Alert>{t('classGame.replayFailed')}</Alert>}
        </div>
      )}
      {view === 'results' && game.me === 'player' && game.next === null && <p className="max-w-xl text-sm text-slate-400">{t('classGame.nextHint')}</p>}
    </div>
  );
};
