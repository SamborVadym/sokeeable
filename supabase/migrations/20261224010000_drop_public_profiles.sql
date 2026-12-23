-- Drop the public_profiles view (Vadym, 2026-12-23, after Supabase's Security Advisor marked it critical).
-- It ran with its owner's rights so it could show other people's nickname and photo, but nothing reads it any more:
-- leaderboards, duels and leagues get names through their own functions (`leaderboard`, `public_name`, `duel_name`,
-- ...), which never return an account id. Keeping it only let any signed-in account, guests included, list the id,
-- name and photo path of every player shown on leaderboards. Players see no change.
drop view if exists public.public_profiles;

select private.record_migration('20261224010000_drop_public_profiles');
