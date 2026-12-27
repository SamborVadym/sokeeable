import { useEffect } from 'react';
import { useLocation } from 'react-router';
import { useAppStore } from '../store/appStore';
import { classGamePath } from '../utils/classGame';

/**
 * The notice of a class game the teacher started again (Play again) for a class the player was in: shown on any page,
 * never during a round, and not on the finished game's page (that page moves into the new game by itself). Opening
 * the new game, or ✕, puts it away.
 */
export const useClassNotice = () => {
  const invite = useAppStore((state) => state.classInvite);
  const roundOn = useAppStore((state) => state.roundOn);
  const setClassInvite = useAppStore((state) => state.setClassInvite);
  const { pathname, search } = useLocation();
  const here = `${pathname}${search}`;
  const path = invite ? classGamePath(invite) : null;
  const arrived = path !== null && here === path;

  useEffect(() => {
    if (arrived) setClassInvite(null);
  }, [arrived, setClassInvite]);

  const onOldPage = invite !== null && here === classGamePath({ id: invite.from, game: invite.game });
  const shown = invite && !arrived && !onOldPage && !roundOn ? invite : null;
  return { invite: shown, path, close: () => setClassInvite(null) };
};
