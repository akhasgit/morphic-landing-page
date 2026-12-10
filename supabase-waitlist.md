# Morphic — waitlist mode, signups, and the admin switch

Status: **plan only, waiting for approval.** Nothing below has been run.

Order: this runs after `supabase-migration.md` (done) and before `supabase-data-copy.md` (not run, and not recommended now). The frontend work is in `waitlist-frontend-brief.md`.

## What this changes, and what it doesn't

Waitlist mode is a **switch**, not a rewrite. The site keeps both versions:

| Waitlist mode | What `morphic.site` shows |
|---|---|
| **Off** (the starting state) | Exactly what it shows today: Add to Chrome, Get the link, plan buttons, Manage account, and every current function. |
| **On** | Join the waitlist buttons, the email pop-up, and the success screen. Emails are saved to Supabase. |

The switch lives at **`morphic.site/4dm1n`**, behind a password. It is a page on the main site, not a separate subdomain. Turning it on or off changes the live site within a few seconds, with no deploy and no code change.

Running this plan **does not change the live site**. Production starts with waitlist mode off. Nothing switches until you turn it on in `/4dm1n`, after the frontend from `waitlist-frontend-brief.md` is deployed.

Turning waitlist mode off later keeps every email collected. The signup list is separate from the switch.

## How it fits together

```text
visitor ──► morphic.site ──► reads site.modes (cached) ──► shows normal or waitlist buttons
                │
                └── waitlist form ──► POST /api/waitlist ──► inserts into waitlist.signups

you ──► morphic.site/4dm1n ──► password ──► switch ──► updates site.modes, clears the cache
```

- **The landing site talks to Supabase directly.** The Morphic API is not deployed anywhere, so neither the waitlist nor the switch can depend on it. The landing site is on Vercel today, so this code lives there.
- **The browser never talks to Supabase.** Every database call happens in the site's server code on Vercel. The database password is a server-only Vercel variable. The Data API stays off, and no Supabase key ships to the browser.
- **Separate schemas and a narrow role.** Signups go in `waitlist.signups`, and the switch in `site.modes`, both apart from Morphic's tables in `public`. The landing site connects as `landing_site`, which can only:
  - add signups (it cannot read, change, or delete them);
  - read the switch;
  - flip the switch.

  It has no access to Morphic's accounts. A leaked landing-site variable cannot reveal the email list. The worst it allows is someone flipping the mode.
- **Transaction pooler, port 6543.** Vercel functions start and stop constantly, which suits the transaction pooler. Every landing-site query is a single statement, so the reasons the Morphic server avoids 6543 do not apply. The Morphic server stays on the session pooler at 5432.
- **Normal visits don't hit the database.** The site caches the mode for up to 60 seconds. The admin switch clears that cache immediately, so a flip shows on the next page load. The 60 seconds only matters if someone changes the mode directly in Supabase rather than through `/4dm1n`.

| | |
|---|---|
| Project | `Morphic`, ref `tnhisufhvlwfsmqpowpw`, East US (North Virginia) |
| Landing connection | `aws-2-us-east-1.pooler.supabase.com:6543`, user `landing_site.tnhisufhvlwfsmqpowpw`, database `postgres` |
| Admin SQL connection | The existing `DATABASE_URL` in `morphic/server/.env.local` (role `postgres`) |

## Schema

Run once as `postgres`:

```sql
-- Signups
create schema waitlist;
revoke all on schema waitlist from public;

create table waitlist.signups (
  id uuid primary key default gen_random_uuid(),
  email text not null check (char_length(email) between 3 and 254 and email = lower(btrim(email))),
  source text not null default 'unknown' check (char_length(source) <= 40),
  environment text not null default 'production' check (environment in ('production', 'preview', 'development')),
  created_at timestamptz not null default now()
);
create unique index signups_email_environment on waitlist.signups (email, environment);

-- The switch: one row per environment, all starting off
create schema site;
revoke all on schema site from public;

create table site.modes (
  environment text primary key check (environment in ('production', 'preview', 'development')),
  waitlist_enabled boolean not null default false,
  updated_at timestamptz not null default now()
);
insert into site.modes (environment) values ('production'), ('preview'), ('development');

-- The landing site's role
create role landing_site login noinherit connection limit 5;
alter role landing_site set statement_timeout = '5s';
alter role landing_site password '<SCRAM-SHA-256 verifier>';
grant usage on schema waitlist, site to landing_site;
grant insert (email, source, environment) on waitlist.signups to landing_site;
grant select (environment, waitlist_enabled, updated_at) on site.modes to landing_site;
grant update (waitlist_enabled, updated_at) on site.modes to landing_site;
```

- **One switch per environment.** Flipping the switch on a Vercel preview changes only previews. Production changes only from `morphic.site/4dm1n`, and local `next dev` uses the `development` row.
- **The switch row can't be removed.** `landing_site` cannot insert or delete rows in `site.modes`, only flip `waitlist_enabled` on the three that exist.
- **One signup per email per environment.** A repeat signup keeps the first row. Preview and local test signups never block the real one and are easy to clear.
- **Lowercase, trimmed email.** The route normalizes it; the check constraint rejects anything else.
- **`source`** records which button the signup came from (`intro`, `nav`, `pricing-pro`, …). Nothing else about the visitor is stored: no IP address, browser, or referrer.
- **Database password.** I generate a random 48-character hex password and send Postgres a precomputed SCRAM-SHA-256 verifier, never the password itself, so it stays out of any statement log. The plain password goes only into the landing site's `LANDING_DATABASE_URL`.
- **Exact query shapes.** The signup insert must use `on conflict do nothing` with no conflict target and no `returning`, because both need read access the role does not have. The switch update is `update site.modes set waitlist_enabled = $1, updated_at = now() where environment = $2`.

New schemas get no grants for `anon` or `authenticated`. Checked on Dec 10, 2026: Supabase's default grants for objects that `postgres` creates apply only to `public`, and the migration already removed `anon` and `authenticated` from those.

## The admin password

The password you chose is **not written in this file or anywhere in the repository**. This file and the frontend brief get pushed to GitHub, and anyone with the repository could read it.

Instead, during step 1 I turn it into a one-way scrypt hash and store only the hash as `ADMIN_PASSWORD_HASH`. The site checks a typed password against that hash. Nobody can recover the password from the hash, including from Vercel's settings.

- **Changing the password.** Ask for a new hash, then replace `ADMIN_PASSWORD_HASH` in Vercel and redeploy.
- **Signing everyone out.** Replace `ADMIN_SESSION_SECRET`.
- **Strength.** It is 11 characters and has been typed into this chat. A longer passphrase that has never been shared anywhere is safer. The Firewall rule in step 9 limits guessing either way.

## Landing site variables

All server-only. None starts with `NEXT_PUBLIC_`, so Next.js never sends them to the browser.

```bash
# morphic-landing-page/.env.local (already ignored by git: .env*)
LANDING_DATABASE_URL=postgresql://landing_site.tnhisufhvlwfsmqpowpw:<password>@aws-2-us-east-1.pooler.supabase.com:6543/postgres
LANDING_DATABASE_CA="-----BEGIN CERTIFICATE-----
...contents of morphic/server/supabase-ca.crt...
-----END CERTIFICATE-----"
ADMIN_PASSWORD_HASH=scrypt:16384:8:1:<salt>:<hash>
ADMIN_SESSION_SECRET=<64 random hex characters>
# Optional. What to show if the database can't be reached and no mode is cached: normal (default) or waitlist.
SITE_MODE_FALLBACK=normal
```

- **No `sslmode` in the URL.** The site passes the CA to `pg` as `ssl: { ca, rejectUnauthorized: true }`. A `sslmode` in the URL would override that and, with this `pg` version, fail without the CA file on disk. Vercel has no copy of the Mac file the Morphic server uses, which is why the certificate travels as a variable.
- **Vercel.** Add all of them to the landing project for **Production** and **Preview**.

### If Supabase can't be reached

- **Mode.** The site keeps showing the last mode it read. If it has never read one, it shows `SITE_MODE_FALLBACK`, which is the normal site unless you set `waitlist`. A failed read is never cached, so the real mode returns as soon as Supabase answers.
- **Signups.** The form shows "Couldn't add you right now. Try again in a moment."
- **The admin page.** It says it can't reach the database and leaves the switch alone.

## Steps

I do, after you approve:

1. Generate locally, printing none of them:
   - the database password and its SCRAM verifier;
   - `ADMIN_PASSWORD_HASH` from the admin password you gave in chat;
   - `ADMIN_SESSION_SECRET`.
2. Run the schema SQL above as `postgres` through `morphic/server/.env.local`.
3. Verify permissions:
   - `landing_site` has exactly: `INSERT` on `email`, `source`, `environment` of `waitlist.signups`; `SELECT` on `site.modes`; `UPDATE` on `waitlist_enabled` and `updated_at` of `site.modes`. Nothing else, and nothing in `public`.
   - `anon` and `authenticated` have nothing in `waitlist`, `site`, or `public`.
   - All three `site.modes` rows exist with `waitlist_enabled = false`.
4. Connect as `landing_site` through port 6543 with the CA, verified TLS:
   - Read the `development` mode.
   - Flip it on and back off.
   - Insert `test@example.com` as `development`.
   - Confirm that reading `waitlist.signups` and deleting from `site.modes` are both refused.
5. As `postgres`, delete the test signup.
6. Append the variables to `morphic-landing-page/.env.local`. Confirm `git status` does not list it.

You do:

7. In Vercel, add `LANDING_DATABASE_URL`, `LANDING_DATABASE_CA`, `ADMIN_PASSWORD_HASH`, and `ADMIN_SESSION_SECRET` to the landing project for Production and Preview. Copy the values from `morphic-landing-page/.env.local`. The Vercel CLI is not signed in here, so I cannot set them.
8. Keep the Data API off on the Supabase project. Nothing here needs it.
9. Add two Vercel Firewall rate-limit rules before sharing the site:
   - `POST /4dm1n`: 5 requests per minute per IP. This slows down password guessing.
   - `POST /api/waitlist`: 10 requests per minute per IP.

After the frontend from `waitlist-frontend-brief.md` is deployed to a preview:

10. On the preview, sign in at `/4dm1n` and turn waitlist mode on. The preview switches to the waitlist; production does not change.
11. Sign up once on the preview. A `preview` row appears in `waitlist.signups`, and the success screen shows.
12. Turn it off on the preview. The normal buttons come back.

After it is merged and deployed to production:

13. Sign in at `morphic.site/4dm1n` and turn waitlist mode on when you're ready.

## Day-to-day

- **Turn waitlist mode on or off.** Go to `morphic.site/4dm1n`, sign in, and flip the switch.
- **If the admin page is unavailable,** run this in the Supabase SQL editor. The site follows within 60 seconds.

  ```sql
  update site.modes set waitlist_enabled = false, updated_at = now() where environment = 'production';
  ```

- **See the signups.** Supabase dashboard → Table Editor → schema `waitlist` → `signups`, and export to CSV there. The dashboard reads through its own connection, so it works with the Data API off. In the SQL editor:

  ```sql
  select email, source, created_at from waitlist.signups where environment = 'production' order by created_at;
  ```

  The admin page does not show emails. That keeps the email list readable only through your Supabase account.
- **Someone asks to be removed.**

  ```sql
  delete from waitlist.signups where email = lower(btrim('<their email>'));
  ```

- **Clear test signups.**

  ```sql
  delete from waitlist.signups where environment <> 'production';
  ```

## Limits

- **Connections.** `landing_site` is capped at 5 connections, and each Vercel function instance holds at most 1. A burst queues briefly rather than crowding out the Morphic server.
- **Abuse.** The signup route checks the email format, a hidden honeypot field, and the request's origin. The Firewall rules in step 9 add per-visitor limits.
- **Privacy.** Collecting emails means the privacy page has to say so. The frontend brief adds a waitlist section that stays in both modes, because collected emails remain after the switch is turned off. A real support address (`NEXT_PUBLIC_SUPPORT_EMAIL`) is needed for removal requests.
- **No confirmation email.** Signups are recorded, not verified, so anyone can enter any address. Double opt-in would need an email provider and is not part of this plan.
- **The normal mode still needs the Morphic API.** With waitlist mode off, pricing and the account pages call the Morphic API, which is not deployed. They show "temporarily unavailable" and sign-in errors until it is, exactly as today.

## Undo

- **Back to the normal site, keeping the signups.** Turn the switch off in `/4dm1n`. Nothing else is needed.
- **Remove the switch entirely.**

  ```sql
  drop schema site cascade;
  ```

  The site then shows `SITE_MODE_FALLBACK`, which is normal unless changed.
- **Remove everything, including every signup.** This cannot be undone, so export the list first.

  ```sql
  drop schema waitlist cascade;
  drop schema site cascade;
  drop role landing_site;
  ```

  Then remove the variables from Vercel and from `morphic-landing-page/.env.local`.
