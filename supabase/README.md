# Supabase

Sokeeable's backend is a Supabase project (Postgres, Auth). The site stays static: the browser talks to Supabase with the
public **publishable key**, and Row Level Security in the database decides what each visitor may read or change.

## Migrations

Every change to the database is a SQL file in `migrations/`, named `<timestamp>_<what>.sql` and applied in name order.
Never edit a migration that has already been applied; add a new one.

To apply one: Supabase dashboard → **SQL Editor** → paste the file → **Run**. (Later this can move to the Supabase CLI,
`supabase db push`, which reads the same folder; it keeps its own list, so then drop `private.schema_migrations`.)

### Which migrations have I run?

Every migration ends with `select private.record_migration('<its file name>');`, which writes a row to
`private.schema_migrations` (a `private` schema the API does not serve, no access for `anon` or `authenticated`).
Never skip that last line, and every new migration gets its own, with its own file name.

- **See what is pending:** paste `supabase/migration_status.sql` into the SQL Editor and run it. Pending migrations are
  listed first (`PENDING`), then the applied ones. `unknown` means the database has a version with no file here.
- **Run all pending at once:** `npm run migrations:combine -- <last applied version>` prints every newer migration as one
  file in order (use `none` for all of them); paste it into the SQL Editor. Or run the pending files one by one, oldest
  first (the file names sort in the right order).
- **First time on an existing database** (this is a one-off): run `migrations/20261215090000_migration_log.sql`, then
  `backfill_applied.sql` (delete the lines of any migration you did not run), then `migration_status.sql`.
- `npm run migrations:sync` rewrites `migration_status.sql` after you add a migration; `npm run migrations:check` (in CI)
  fails when a migration lacks its last line, the status file is stale, or the log of a fresh database differs from the files.
  None of these touch a real database or need a key.

Every new table must `enable row level security` and have policies in the same migration.

`npm run test:sql` (also in CI) runs every migration in an in-memory Postgres (PGlite) with small stand-ins for
Supabase's `auth` and `storage`, then the cases in `tests/*.sql`. A case is a block that starts with `-- case: <title>`;
a title starting with `FAIL` must raise an error. Add cases for every new rule, especially what a player must not be
able to do.

`npm run check:rls` (also in CI) applies the migrations the same way and checks the database design: every public table has
Row Level Security, no table is writable by signed-out visitors, no write policy is always true, every `security definer`
function fixes its `search_path`, and only reviewed functions are callable signed out. It needs no Supabase access. A
deliberate exception goes into the lists at the top of `scripts/check-rls.mjs`, with the reason. CI also runs
`supabase db lint` (Postgres's own linter) in a separate job that doesn't block yet.

## Keys

Create `.env.local` in the repo root (git ignores it) with the values from Project Settings → API Keys:

```
VITE_SUPABASE_URL=https://your-project-ref.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=sb_publishable_...
# "true" once the Google provider is enabled (Authentication → Sign In / Providers).
VITE_AUTH_GOOGLE=false
# Push notifications (optional, public): the VAPID public key. They are offered only in a production build.
VITE_VAPID_PUBLIC_KEY=
```

- Without these the site works as before, just without sign-in.
- The URL and the publishable key are public by design and end up in the built site.
- The **secret** key (and the legacy `service_role` key) bypasses Row Level Security. It never goes into this repo,
  the app or a chat.

## Seed data (the grammar quiz questions)

`seed/grammar_questions_NN.sql` files hold the quiz's question bank; they are the only copy outside the database, so keep
them if you may need to rebuild it. They are plain SQL: run one in the SQL Editor after the `grammar_questions` migration.
Running one twice is safe: sentences that are already there are skipped. To add questions, write a new
`grammar_questions_NN.sql` in the same shape (four different options, `correct_index` from 0, both explanations, one `___`
blank in the prompt) and run it; the table's checks reject a bad row. A question that is wrong is hidden with
`update public.grammar_questions set active = false where id = '…'`.

From batch 2 on, new questions come as a migration instead (`20261223210000_grammar_questions_02.sql`), so the
migration log shows whether they are in. It is written by `scripts/grammar-quiz/build.py` from `questions_02.py`, which
also checks every question: four different options, one blank, both explanations, no word doubled once the answer is in,
and no prompt that repeats or nearly repeats one already in the bank. A new batch gets its own `questions_NN.py` and
migration in the same way.

`seed/words.sql` loads Word Builder's words (dictionary, big words, Ukrainian translations) and works out every big
word's answers. It is now the **only copy** of the Ukrainian translations (the game reads them from the database), so edit the file
itself and run it in the SQL Editor (after the `words` migration). Running it again updates the words and removes ones no
longer in the game.

## Auth settings to keep in step with the app

- Authentication → Providers → Email → **Minimum password length: 8**, and **Password requirements: letters and digits**. The app asks for the same (`src/utils/credentials.ts`), but only this setting stops a client that skips the app.

## Extra words and the round check

`seed/extra_words.sql` loads the "extra words" (real words that fit inside a big word but are not in the game's list;
the online dictionary may confirm only these). Run it after the `extra_words_and_round_check` migration and the words
seed. The migration also adds a check on saved Word Builder rounds: every found word must be an answer of the round's
big word, or an extra word that fits its letters.

## Scheduled jobs

`20261216120000_platform_stats.sql` schedules `refresh-platform-stats` with pg_cron (every 10 minutes). If the migration prints "pg_cron is not available", enable pg_cron under Database → Extensions and run the migration's last block again. Check the job under Integrations → Cron.

`20261223180000_push_notifications.sql` schedules `push-send` (every minute: asks the `send-push` Edge Function to send
waiting notifications, through pg_net, only when something waits) and `push-streak` (on the hour: queues streak
reminders for players whose device shows 19:00-19:59).

## Push notifications

Duel invitations, someone taking up your duel, and the evening streak reminder. The app subscribes a browser and saves it
with `save_push_subscription`; database triggers and `push-streak` put rows in `push_outbox`; `push-send` calls the Edge
Function in `functions/send-push/`, which takes the rows with `claim_push_batch` and sends them (VAPID, `npm:web-push`).
The notification's text is written by the service worker (`src/sw.ts`) from `src/locales/*/push.ts`.

Setting it up (once; the keys are Vadym's to handle, never in the repo or a chat):

1. On your computer: `npx web-push generate-vapid-keys`. It prints a public key and a private key.
2. Supabase → Edge Functions → Secrets: add `VAPID_PUBLIC_KEY` (the public key), `VAPID_PRIVATE_KEY` (the private key),
   `VAPID_SUBJECT` (`mailto:` and an address the push services can write to) and `PUSH_TRIGGER_KEY`: run
   `select trigger_key from private.push_settings;` in the SQL Editor and paste the result (the key the database shows
   the function on every call; the function refuses any call without it, and any call while a secret is missing).
3. GitHub → the repo's Settings → Secrets and variables → Actions → **Variables**: `VITE_VAPID_PUBLIC_KEY` = the public
   key. Then run the Deploy workflow again, so the site offers notifications.
4. Supabase → Edge Functions → Deploy a new function → Via editor: name `send-push`, paste `functions/send-push/index.ts`,
   deploy, and switch **Enforce JWT verification** off in its settings (the database has no JWT to send; the function
   checks `PUSH_TRIGGER_KEY` instead). With the Supabase CLI instead:
   `supabase functions deploy send-push --no-verify-jwt`.

A new key pair later means every device has to turn notifications on again. To check it works: Integrations → Cron
shows `push-send` runs, and Edge Functions → `send-push` → Logs shows `{"sent":…}`.


## Live updates (Realtime)

Duels and class games update in real time through Supabase Realtime's Broadcast from the Database
(`20261226240000_live_updates.sql`). Nothing needs turning on in the dashboard: the triggers call `realtime.send` on
private topics (`user:<id>`, `class:<id>`, `class:<id>:teacher`), and the policy "Listen to own live topics" on
`realtime.messages` lets each person join only their own. A signal holds only a game name and an id; Realtime keeps it
in `realtime.messages` for a few days and deletes it itself. If Realtime is down, sending does nothing and the app
reads on its clocks as before.

Limits to watch (Usage page): the Free plan allows 200 connections at once (one per open tab of a signed-in player or
guest) and 2 million messages a month; Pro includes 500 connections and 5 million messages.
