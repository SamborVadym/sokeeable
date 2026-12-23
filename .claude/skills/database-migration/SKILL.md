---
name: database-migration
description: How to write a Sokeeable Supabase migration, and the steps to run merged migrations in the Supabase SQL Editor and confirm none is pending. Use for any database change or after a PR with migrations merges.
---

# Sokeeable database migrations

The rules are in the root `CLAUDE.md` (Backend) and `supabase/README.md`. This skill lists the steps. It gives no
permission: whether a migration may be run on the live database is Vadym's call, in his own words. Without it, stop
after step A and tell him which files to run.

Vadym's limits: never change Supabase auth settings, and never run `supabase/seed/english_traps.sql`, without asking him
first. No secret or service_role key, password or token ever goes into the repo, a file, a command or a chat.

## A. Writing a migration (in the PR)

1. A new file `supabase/migrations/<14-digit timestamp>_<lowercase_words>.sql`. The timestamp must be later than every
   file on `main`; check open PRs too, so two threads don't pick the same one. Never edit or rename a file that may
   already be applied: write a new one.
2. New tables: `enable row level security`, policies, explicit `grant`s (nothing for `anon` unless needed). A shared
   function you change (`played_results`, `league_points`, `my_achievements`, `my_duels`, ...) starts from its latest
   version: find the newest migration that defines it.
3. Last statement: `select private.record_migration('<file name without .sql>');`
4. `npm run migrations:sync` (rewrites `supabase/migration_status.sql`), then `npm run test:sql`, `npm run check:rls`,
   `npm run migrations:check`. Add cases to `supabase/tests/`.
5. The PR body says which migrations to run after the merge, in order, and what to check after (for example a row count).

## B. Running it after the merge

The SQL Editor is reached through Claude in Chrome, where Vadym is signed in to Supabase (project `lexiplay`, ref
`ieqekxogbvwfxpphauct`): `https://supabase.com/dashboard/project/ieqekxogbvwfxpphauct/sql/new`.

1. Make sure the PR is merged and note the merge commit's sha.
2. Load the Chrome tools, then `tabs_context_mcp`. If Chrome isn't connected, tell Vadym in one line (Chrome open, the
   extension on) and wait; don't switch to a browser where he isn't signed in, and never ask for his password.
3. Open one new SQL Editor tab. Run `supabase/migration_status.sql` first to see what is pending (pending rows come first).
   If a file you expect is already applied, someone ran it: skip it.
4. For each pending file, oldest first: put its text in the editor without typing it, e.g. in the page
   `const sql = await (await fetch('https://raw.githubusercontent.com/SamborVadym/sokeeable/<sha>/supabase/migrations/<file>')).text(); window.monaco.editor.getModels()[0].setValue(sql);`
   then click **Run**. Seed files only when the PR says so.
5. Supabase shows a "destructive operations" dialog for migrations that drop or replace functions: read what it lists,
   and if it is what the migration does, confirm with **Run query**.
6. Read the result. On an error, stop: don't edit the SQL in the editor or run parts of it. Report the error and fix it
   with a new migration in a PR.
7. Run `migration_status.sql` again and confirm 0 pending and the applied count equals the files in
   `supabase/migrations/`. Check what the PR named (row counts of a new bank, etc.). The editor shows at most 100 rows
   and cuts cells at 1000 characters, so wrap a big query in `json_agg`.
8. Leave no unsaved query tabs behind: close the tab you used (discard the snippet) so the next run starts clean.
9. Report: which files ran, the applied/pending count, and any check. Save the run in project memory (`lexiplay-migrations.md`).

## When something gets stuck

- Auto mode blocks the Run click: follow the thread rules (ask the coordinator for Vadym's messages that allow it; if
  still blocked, ask Vadym with a decision card). Never get around the block another way.
- Editor text didn't change: the Monaco model may not be ready; reload the tab and set it again.
- `relation private.schema_migrations does not exist`: the log migration `20261215090000_migration_log.sql` isn't
  applied; ask Vadym before doing anything else.
- An `unknown` row in the status: the database has a version with no file (renamed or deleted file). Tell Vadym; don't
  delete rows from the log.
