# Morphic — copy local data into Supabase

Status: **plan only, waiting for approval.** Nothing has been copied. The local Docker database and the US Supabase project are both unchanged by this file.

This follows `supabase-migration.md`, which set up the US `Morphic` project and created its tables empty, and `supabase-waitlist.md`, which added the `waitlist` schema for landing-page signups and the `site` schema for the waitlist-mode switch. This plan copies the rows that exist in the local Docker database into Morphic's tables in `public`. The local database is copied, not moved: it keeps everything and stays the test database.

The waitlist is not part of this copy and is never touched by it. Its emails exist only in Supabase, and the local database has no `waitlist` schema.

## Short answer

The copy can be done without breaking the server, as long as it is **data only**, **skips `schema_migrations`**, and runs as **one transaction**. Done any other way, it fails partway or leaves Supabase half-filled (see "What breaks if done differently").

It is also low value. Every local row is test data:

| Table | Local | Supabase now | What it is |
|---|---|---|---|
| `users` | 1 | 1 | Local: `dev@morphic.local`. Supabase: `supabase-smoke@morphic.local`, made by the setup check. Neither has a Google account. |
| `subscriptions` | 1 | 1 | Each user's free plan |
| `auth_sessions` | 1 | 1 | Each user's login session |
| `access_campaigns` | 1 | 0 | The tester access code campaign (stored as an HMAC digest, not the code) |
| `access_admin_events` | 1 | 0 | The record of creating that campaign, actor `local-test-setup` |
| `schema_migrations` | 2 | 2 | The same two versions on both sides. Never copied. |
| Every other table | 0 | 0 | No conversations, prompts, usage, saved keys, Stripe data, or deletions |
| `waitlist.signups` | — | Real signups | Landing-page emails. No local copy exists. Not copied, not changed, not deleted. |

Counted on Dec 10, 2026, before the waitlist existed. Both databases run Postgres 17 (local 17.11, Supabase 17.12), so the local `pg_dump` is compatible.

## What breaks if done differently

| Approach | What happens |
|---|---|
| Full dump (schema and data) | Every `CREATE TABLE` fails with `relation already exists`, because the server already created the tables in Supabase. Without stop-on-error, the data then loads around those errors and the result is hard to reason about. |
| Data only, including `schema_migrations` | Both sides already have versions `001` and `002`, so that table hits a duplicate key. Outside a transaction, the other tables load and this one doesn't. |
| `--disable-triggers` | Needs a superuser. Supabase's `postgres` role is not one, so the restore stops. |
| Not in a single transaction | Any failure leaves some tables copied and others not. |
| Copying while new Supabase rows appear | The dump resets the `usage_events` id sequence to the local value. If Supabase has usage rows by then, the next usage insert collides with an existing id. Today both sides have none. |
| Through Node's `pg` client instead of `psql` | `pg_dump` 17.11 writes `\restrict` lines that only `psql` understands, so the script fails on the first line. |

| Dump without `--schema=public` | The local database has no other schema today, so nothing extra would copy. The flag keeps it that way if someone later adds a local `waitlist` schema for testing; test emails would otherwise land beside real ones. |

Grants are not a risk. A data-only copy adds rows, not tables, so the lockdown from `supabase-migration.md` (no access for `anon` or `authenticated`) stays as it is, and `landing_site` keeps its narrow access to `waitlist` and `site`.

## What the copied rows mean later

- **Sign-ins.** The copied session only works while the server uses the same `SESSION_SECRET` as `morphic/server/.env`. It does today. With it, a browser already signed in to the local dashboard as `dev@morphic.local` stays signed in after the switch. Without it, that browser has to sign in again. The extension's sign-in on each device lives in Chrome and is not part of either database.
- **Tester code.** The campaign is keyed by an HMAC of the code using `SESSION_SECRET`. It redeems on Supabase only while that secret is unchanged. A production server with its own secret cannot match it, so production needs the code created again there.
- **Creating codes on Supabase.** The `access-code` script reads only `server/.env`, so as configured it creates codes in local Docker, not Supabase. Pointing it at Supabase means passing `DATABASE_URL` explicitly for that one command.
- **Production.** Dev sign-in is off in production (`MORPHIC_DEV_AUTH=0`), so the copied test users can never sign in there. They stay as harmless but misleading rows until removed (see "Before launch").

## Steps

Before starting:

1. Stop any Morphic server pointed at Supabase, including the one from `supabase-migration.md` step 9 on port 8788, so nothing writes to `public` during the copy. The landing site can stay live; waitlist signups write to a different schema and do not interfere.

I do, after you approve:

2. Recount both databases. Stop if the counts in `public` differ from the table above, for example if Supabase now has usage rows or an access campaign, and report what changed. Record the `waitlist.signups` count.
3. Copy the CA certificate into the local Postgres container so `psql` there can verify Supabase: `docker cp morphic/server/supabase-ca.crt server-postgres-1:/tmp/supabase-ca.crt`.
4. Inside the container, pipe a data-only dump straight into Supabase:

   ```bash
   pg_dump -U morphic -d morphic --data-only --schema=public --exclude-table=public.schema_migrations --no-owner --no-acl \
     | psql "$TARGET" --single-transaction -v ON_ERROR_STOP=1
   ```

   `TARGET` is the Supabase URL from `morphic/server/.env.local` with `sslrootcert` pointed at `/tmp/supabase-ca.crt`. It is passed into the container as an environment variable and never printed. If any statement fails, `psql` stops and Supabase is left exactly as it was before step 4.
5. Remove the certificate copy from the container.

## Checks

6. Supabase has 2 users (`dev@morphic.local` and `supabase-smoke@morphic.local`), 2 subscriptions, 2 sessions, 1 access campaign, and 1 admin event. `schema_migrations` still has its 2 rows.
7. Grants for `anon` and `authenticated` on `public`, `waitlist`, and `site` are still zero. `landing_site` still has only the access listed in `supabase-waitlist.md`, and `site.modes` is unchanged.
8. `waitlist.signups` has at least the count recorded in step 2. It can only grow, from live signups during the copy.
9. Start the server on Supabase once and sign in through the dev sign-in as `dev@morphic.local`. It returns the copied user's id rather than creating a new one.
10. The local Docker database still has its original counts.

## If you skip the copy

Nothing breaks. Supabase keeps only the smoke-test account. `dev@morphic.local` is created fresh, with a new id, the first time the dev sign-in is used against Supabase. Any browser signed in to the local dashboard has to sign in again. The tester code has to be created again on Supabase with the `access-code` script before anyone can redeem it there.

## Before launch

Remove every test account from the Supabase project before real users arrive. Accounts without a Google identity can only come from dev sign-in:

```sql
delete from access_campaigns where id = '<copied campaign id>';
delete from access_admin_events where id = '<copied admin event id>';
delete from users where google_sub is null;
```

Deleting a user also deletes its subscription, session, and other rows through `ON DELETE CASCADE`. Usage rows keep their cost with the user cleared.

None of this touches the waitlist. Waitlist emails are not Morphic accounts and have no `users` row. Clearing preview and local test signups is separate, in `supabase-waitlist.md`.

## Undo

Delete the copied rows by the ids recorded in step 2: the `dev@morphic.local` user (its subscription and session go with it), the access campaign, and the admin event. The smoke-test account, the tables, and every waitlist signup stay. The local Docker database is never modified, so there is nothing to undo there.
