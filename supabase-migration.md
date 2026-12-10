# Morphic — Supabase as hosted Postgres

Status: **plan only, waiting for approval.** Nothing below has been run. No file outside this one has changed, and nothing has been written to Supabase.

Supabase hosts the Postgres database the Morphic server already uses. It does not replace the server, Google sign-in, Stripe, or the Morphic session. The extension and the dashboard keep calling the Morphic API, never Supabase directly. Supabase Auth, Realtime, Storage, Edge Functions, and the Data API stay unused.

## Target

| | |
|---|---|
| Organization | akshikrish's projects (`vercel_icfg_z20gaWP3zeX6jtQyFbW2QHSJ`, billed through Vercel) |
| Project | New primary project `Morphic`, created in step 2 |
| Region | East US (North Virginia), `us-east-1` |
| Connection | Session pooler on port 5432. The host and the `postgres.<ref>` user come from the new project after it exists. |

The US project is Morphic's primary and only database. Supabase fixes a project's region when the project is created; neither the project nor its primary database can move afterwards, and read replicas in another region do not change where writes go. The existing Mumbai project (ref `pbkktytouvrymgxakygj`) is renamed `Morphic (Mumbai, unused)` in step 1 so the two are not confused, and it is never connected to.

`us-east-1` sits next to Vercel's default function region (Washington, D.C.) and the default US region on most API hosts. If the API host ends up on the West Coast, use `us-west-1` (North California) instead; nothing else in this plan changes.

Creating the project is the only step that makes a database. Morphic's 21 tables then come from the server's first boot (`PostgresStore.init()` and the launch storage init), so there is no SQL schema to paste into Supabase.

A second project in this org may add a charge, depending on the org's Supabase plan.

The session pooler on port 5432 is the right choice. The transaction pooler on port 6543 breaks the server, which holds `pg_advisory_xact_lock` and `SET LOCAL lock_timeout` across statements in one transaction.

## Where the password goes

The new project gets a new password. The one sent in chat for the Mumbai project is not reused. I generate a random 48-character hex password, pass it to the Supabase CLI through the `SUPABASE_DB_PASSWORD` environment variable, and write it straight into `morphic/server/.env.local`. It is never printed, and hex needs no URL encoding. It does not go in this file, in source, or in the landing site.

- The landing site never connects to the database; it calls the Morphic API. Its `.env.local` stays as it is.
- `.env.local` is already ignored in both repos (`.env.*` in `morphic/.gitignore`, `.env*` in `morphic-landing-page/.gitignore`). `git check-ignore` confirms both, so no `.gitignore` edit is needed for it.
- To see the password later, open `morphic/server/.env.local`, or reset it from the Supabase dashboard and update that file.

```bash
# morphic/server/.env.local
DATABASE_URL=postgresql://postgres.<new ref>:<generated password>@<new pooler host>:5432/postgres?sslmode=verify-full&sslrootcert=<absolute path>/morphic/server/supabase-ca.crt
```

The server loads `server/.env` today, not `.env.local`. Step 3 below adds `.env.local` as a second file so its `DATABASE_URL` replaces the local Docker one. Node lets a later env file override an earlier one, and real environment variables still win over both.

### TLS

The installed `pg-connection-string` (2.14.1) treats `sslmode=require` as full certificate verification. Supabase's certificate chains to Supabase's own root, which Node does not trust by default, so a plain `sslmode=require` URL fails with `self-signed certificate in certificate chain`. The fix is the project's CA certificate:

- Download it from the Supabase dashboard: the new US `Morphic` project → Database settings → SSL configuration → Download certificate.
- Save it as `morphic/server/supabase-ca.crt` and add that filename to `morphic/.gitignore` under "Local credentials". It is not secret, but it is per-project and does not belong in the repo.

Turning verification off (`rejectUnauthorized: false` or `uselibpqcompat=true&sslmode=require`) would also connect. It is not part of this plan, because it lets anything on the network pose as the database.

## Lock down Supabase's public API first

This replaces the earlier note to leave row-level security alone. Supabase grants its public API roles, `anon` and `authenticated`, access to every new table in `public` by default. The server would create `users`, `auth_sessions`, `user_secrets`, `subscriptions`, and the conversation tables there. With the Data API on, anyone holding the project's publishable key could reach them over HTTP.

Two locks, both before the server's first boot:

1. **Dashboard (you):** Project settings → Data API → turn the Data API off.
2. **SQL (me), run once as `postgres`:** remove the default grants so tables the server creates later never get them.

```sql
alter default privileges for role postgres in schema public revoke all on tables from anon, authenticated;
alter default privileges for role postgres in schema public revoke all on sequences from anon, authenticated;
alter default privileges for role postgres in schema public revoke all on functions from anon, authenticated;
revoke all on all tables in schema public from anon, authenticated;
revoke all on all sequences in schema public from anon, authenticated;
revoke all on all functions in schema public from anon, authenticated;
```

`service_role` keeps its grants; that key never leaves server-side tooling, and the Morphic server does not use it. The Morphic server connects as `postgres`, which owns the tables, so it keeps full access.

## Code changes in the `morphic` repo

Small and local. None of them changes behavior against the local Docker database.

| File | Change |
|---|---|
| `server/package.json` | `dev`, `start`, and `preflight` load `--env-file-if-exists=.env.local` after `.env`. The admin scripts (`access-code`, `hosted-spend`, `restore-deletions`) keep reading only `.env`, so they never point at Supabase by accident. |
| `server/src/store/postgres.ts` | `new pg.Pool({ connectionString, max: 10, keepAlive: true })` |
| `server/src/deletion-ledger.ts` | Same `keepAlive: true` on the ledger pool. |
| `.gitignore` | Add `server/supabase-ca.crt`. |

Supabase drops idle connections. Without `keepAlive`, a dev server left alone for a while fails its next query with `Connection terminated unexpectedly`. Local Docker never does this, which is why it has not shown up.

## Steps

You do first:

1. Rename the Mumbai project (ref `pbkktytouvrymgxakygj`) to `Morphic (Mumbai, unused)` in its Project settings → General.

I do, after you approve:

2. Create `Morphic` in `us-east-1` under akshikrish's projects with `supabase projects create`, using the generated password. Read the new ref and pooler host back from the CLI, and confirm the region is `us-east-1`. If the CLI refuses because this org is managed through Vercel, I stop and you create the project from the Supabase or Vercel dashboard instead, with the same name and region. You then save its password into `morphic/server/.env.local` yourself.

You do, once the project exists:

3. Turn off the Data API on the new `Morphic` project. Download its CA certificate and save it at `morphic/server/supabase-ca.crt`.

I do:

4. Make the code changes in the table above. Run `npm run typecheck` and the server tests against local Docker to confirm nothing else moved.
5. Write `morphic/server/.env.local` with the new project's URL and the TLS parameters. Confirm `git status` does not list it and `git check-ignore` matches it.
6. Connect once with the Postgres client in the local Docker container, without printing the URL. Confirm TLS, the `postgres` role, and that `public` has no tables yet.
7. Run the privilege SQL above. Confirm `information_schema.role_table_grants` shows nothing for `anon` or `authenticated`.
8. Stop any local Morphic server, then start it once with `npm run dev -w @morphic/server`. Its boot creates the tables in Supabase.
9. Verify: list the 21 tables, check the grants again now that the tables exist, call `GET /v1/me` through the dev sign-in, leave the server idle for 10 minutes, and call it again.
10. Report back with table and row counts. No data is copied from local Docker; the `dev@morphic.local` account stays local.

## Limits on this project

- **One server process.** In session mode each pool connection holds a database connection. The server opens up to 10, the ledger 4 when enabled, and small Supabase computes cap pooler connections at around 15. A second server against this project, for example local dev and a deployed API at once, will run out.
- **Not the test database.** `TEST_DATABASE_URL` stays on local Docker. The end-to-end suite creates and drops schemas.
- **Pausing.** If this org is on Supabase's free plan, the project pauses after a week without traffic, and the server fails at boot until it is resumed. Check the plan before anything production-facing depends on it.

## Not in this round

- **The Mumbai project.** `Morphic (Mumbai, unused)` (`pbkktytouvrymgxakygj`) stays empty, apart from the rename. Delete it from the Supabase dashboard once the US project works. Deleting a project cannot be undone. If you keep it, reset its password, since the old one was shared in chat.
- **Deletion ledger.** Production needs a second, separately restorable database for `DELETION_LEDGER_DATABASE_URL`, and `loadConfig` rejects one on the same host and database as `DATABASE_URL`. That means a second Supabase project, which is a billing decision. Leave `DELETION_LEDGER_DATABASE_URL` empty for now.
- **Production API host.** Production gets its own `DATABASE_URL` in the host's secret manager, not this `.env.local`.
- **Vercel environment variables.** The Supabase–Vercel integration may have added `POSTGRES_*` or `SUPABASE_*` variables to the Vercel project. Nothing reads them.
- **Backups and restore drill.** Check that Supabase backups are on before real users arrive, then run the existing restore drill against a copy.

## Undo

- Delete `morphic/server/.env.local`. The server reads `server/.env` again and goes back to local Docker.
- The code changes are safe to keep; revert them with git if wanted.
- To empty the Supabase database, drop Morphic's tables from `public`. The project itself stays.
- To remove the US `Morphic` project entirely, delete it from the Supabase dashboard. That cannot be undone.
