# Brief: a switchable waitlist mode and a `/4dm1n` admin page

For Claude Code. Work in the `morphic-landing-page` repository only. You also have the `morphic` repository (Chrome extension and API server) for context. Do not change anything in `morphic`.

## Goal

Add a **waitlist mode** that an admin can turn on and off at `/4dm1n` without a deploy.

- **Off:** the site is exactly what it is today, with the same buttons, links, copy, and behavior. Off is the default.
- **On:** every "Add to Chrome", "Get Morphic", "Get the link", and plan sign-up button becomes **Join the waitlist**. A visitor enters an email, it is saved in Supabase, and they see a success screen with confetti, a giant tick, and the words **You are on the waitlist**.

**Do not delete or rewrite the current call-to-action code.** Both modes ship together, and the switch picks one at request time.

## Read first

- `AGENTS.md`. This is Next.js 16.4.6; APIs differ from older versions. Read the relevant guides in `node_modules/next/dist/docs/` before writing code, at least:
  - `01-app/01-getting-started/15-route-handlers.md`
  - `01-app/01-getting-started/07-mutating-data.md`
  - `01-app/01-getting-started/05-server-and-client-components.md`
  - `01-app/02-guides/server-and-client-boundary.md`
  - `01-app/02-guides/caching-without-cache-components.md`
  - `01-app/03-api-reference/04-functions/unstable_cache.md`, `revalidateTag.md`, and `cookies.md`
- `supabase-waitlist.md`: the database side (schemas, role, variables, query shapes). It is already decided. Do not run anything from it, and do not connect to Supabase.
- `src/components/ui/InstallButton.tsx`, `StoreLink.tsx`, `Sheet.tsx`, `EmailSheet.tsx`, `Providers.tsx`, `src/store/ui.ts`, `src/lib/analytics.ts`, `src/config/site.ts`, `src/app/layout.tsx`. The new pieces should follow these components' style: glass surfaces, `btn` classes, `motion/react` with `LazyMotion`, Radix `Dialog`, zustand UI store, `track()` for analytics.

## 1. Reading the mode

`src/lib/site-mode.ts`, server-only:

- `getSiteMode(): Promise<"normal" | "waitlist">` reads this environment's row:

  ```sql
  select waitlist_enabled from site.modes where environment = $1
  ```

  Environment: `process.env.VERCEL_ENV` when it is `production` or `preview`, otherwise `development`.
- Wrap the read in `unstable_cache` with tag `site-mode` and `revalidate: 60`. Do **not** enable `cacheComponents` or `use cache`; this app does not use Cache Components.
- **A failed read must never be cached.** The cached function throws on any error. `getSiteMode` catches it, logs only the Postgres error code, and returns `process.env.SITE_MODE_FALLBACK === "waitlist" ? "waitlist" : "normal"`.
- In the root layout (`src/app/layout.tsx`), call `getSiteMode()` and give the result to a small client context, `SiteModeProvider` with a `useSiteMode()` hook, wrapped inside `Providers`. Every client component reads the mode from it. The first server render must already be in the right mode, with no flash of the other one.
- The homepage and other pages may become dynamic because of this. That's acceptable. Keep them otherwise as they are.

### Database connection

`src/lib/landing-db.ts`, server-only, shared by the mode read, the waitlist route, and the admin switch. Add `pg@8.23.1` and `@types/pg@8.23.1`, the versions the `morphic` server uses, pinned exactly with no `^`.

```ts
new pg.Pool({
  connectionString: process.env.LANDING_DATABASE_URL,
  ssl: { ca: process.env.LANDING_DATABASE_CA, rejectUnauthorized: true },
  max: 1,
  idleTimeoutMillis: 10_000,
  connectionTimeoutMillis: 5_000,
})
```

- Create the pool lazily, once per server instance, at module scope.
- `LANDING_DATABASE_URL` has no `sslmode`; TLS comes only from the `ssl` option. Do not add `sslmode`, and do not turn off `rejectUnauthorized`.
- If either variable is missing, act as if the database is unreachable.
- Use ordinary unnamed parameterized queries, never named or prepared ones, because the connection goes through Supabase's transaction pooler.
- Never log connection strings, emails, passwords, or request bodies.
- Do not use the Supabase JavaScript client or any Supabase API key. None of these variables may be imported into client code or given a `NEXT_PUBLIC_` prefix.

## 2. Calls to action in both modes

Add `src/components/ui/CtaButton.tsx`. It takes the same props as `InstallButton` (`tile`, `size`, `variant`, `short`, `sweep`, `className`, `style`, `icon`, `onPointerEnter`).

- In `normal` mode it renders `InstallButton`, unchanged.
- In `waitlist` mode it renders `WaitlistButton`: the same look, opening the waitlist dialog with `source = tile`. Labels: full **Join the waitlist**, short **Join waitlist**. It is the same on every device, with no browser detection and no mobile special case.

Every row below keeps today's behavior in normal mode and changes only in waitlist mode:

| Where | Waitlist mode |
|---|---|
| `src/components/tiles/intro/HeroCtas.tsx`, `InstallButton tile="intro"` | Inline email form (below), keeping the brand sweep and the dot-field shockwave on hover |
| `src/components/tiles/intro/IntroTile.tsx`, `StoreLink` badge "Now on the Chrome Web Store →" | Same badge styling, text **Waitlist open**, opens the dialog with source `intro-eyebrow` |
| `src/components/tiles/intro/IntroTile.tsx`, "Free plan · No credit card · Chrome on desktop" | **Free to join · Chrome on desktop** |
| `src/components/chrome/FloatingChrome.tsx`, `InstallButton tile="nav"` | `CtaButton`; waitlist label short |
| `src/components/chrome/FloatingChrome.tsx`, **Manage account** link | Hidden |
| `src/components/chrome/MobileDock.tsx`, `InstallButton tile="dock"` | `CtaButton` |
| `src/components/pages/PageShell.tsx`, `InstallButton tile="page-header"` | `CtaButton` |
| `src/components/ui/SiteFooter.tsx`, **Manage account** link | Hidden |
| `src/components/tiles/getmorphic/GetMorphic.tsx`, `InstallButton tile="get-morphic"` and "Free plan · No credit card" | `CtaButton` (keep the M breathing on hover) and **Free to join** |
| `src/components/tiles/getmorphic/GetMorphic.tsx`, toast "Copied — paste it into Morphic after installing" | **Copied — try it when Morphic launches** |
| `src/components/tiles/pricing/Pricing.tsx`, free plan `InstallButton` and paid `PaidCta` | A waitlist button on every plan, sources `pricing-free`, `pricing-pro`, `pricing-power`. No checkout link, and no "Install, then upgrade in Settings". |
| `src/components/tiles/pricing/Pricing.tsx`, "Cancel anytime · Secure checkout by Stripe · Card required for paid plans" | **Prices are planned for launch. Join the waitlist to hear first.** |

Unchanged in both modes:

- `src/app/account/**`, `src/proxy.ts`, `EmailSheet.tsx`, `/welcome`, `/uninstall`. In waitlist mode they are unlinked but still reachable by URL.
- `src/config/site.ts` values (`chromeStoreUrl`, `checkout`, `upgradeFlow`, `emailCaptureEndpoint`).
- The pricing tile's catalog loading from `/api/catalog`.

In waitlist mode, keep `EmailSheet` from mounting unless something still opens it.

### Inline form in the hero (waitlist mode)

An email field and a **Join the waitlist** submit button in one row, wrapping to two rows on narrow screens. It submits with source `intro`. On success it opens the dialog directly in its success state, so the confetti and tick always appear in the same place.

### The waitlist dialog

`src/components/ui/WaitlistDialog.tsx`, loaded with `next/dynamic` the first time it opens, like `EmailSheet`. It is a centered glass dialog on desktop and a bottom sheet on mobile; reusing `Sheet` on mobile is fine. Use the existing `--brand` colors and `btn btn-primary`.

Form state:

- Title **Join the Morphic waitlist**. One line under it: **One email when Morphic launches. Nothing else.**
- Email input: `type="email"`, `autoComplete="email"`, `inputMode="email"`, `required`, `maxLength={254}`, a visible label, and autofocus when the dialog opens.
- A honeypot text input named `company`, hidden from people and screen readers: off-screen, `tabIndex={-1}`, `aria-hidden`, `autoComplete="off"`. Send it with the request.
- Submit button **Join the waitlist**. While sending, it is disabled and shows a spinner.
- Under the button, in small text: **By joining, you agree to our [Privacy policy](/privacy).**
- On error, an inline message under the field, announced with `role="alert"`. The typed email stays. Messages:
  - 400 response: **Enter a valid email address.**
  - Anything else, including network failure: **Couldn't add you right now. Try again in a moment.**

Success state, replacing the form in the same dialog:

- A **giant tick**: a circle of about 120px in the brand color with a white check. The circle scales in with a spring, then the check draws itself (SVG `pathLength`).
- **Confetti**: one burst from behind the tick when the success state appears. Use `canvas-confetti`, imported dynamically on success only so it stays out of the landing bundle. Add `canvas-confetti` and `@types/canvas-confetti` with exact versions.
- Heading exactly **You are on the waitlist**, focused when it appears and inside a `role="status"` region.
- A **Close** button.
- With reduced motion (`prefers-reduced-motion`; the app already sets `MotionConfig reducedMotion="user"`): no confetti, and the tick appears already drawn.

Closing the dialog resets it to an empty form.

### UI store and analytics

- In `src/store/ui.ts`, add waitlist state beside the existing email-sheet state: open, source, and whether to open in the success state. Add `openWaitlist(source)` and `showWaitlistSuccess()`.
- Add `waitlist_open`, `waitlist_submit`, `waitlist_success`, and `waitlist_error` to `AnalyticsEvent` in `src/lib/analytics.ts`. Fire them with `{ source }`, plus `{ status }` for errors. **Never send the email address to analytics.**

### Privacy page, both modes

In `src/app/privacy/page.tsx`, add a **Waitlist** section before "Account and billing". It stays when waitlist mode is off, because the collected emails remain:

> If you join the waitlist, Morphic stores your email address, which button you used, and when you joined. It is used only to tell you when Morphic launches. The list is held in a database hosted by Supabase in the United States. To be removed, email {support email}.

Use `site.supportEmail` through the existing placeholder helpers. Keep the page's "Preview for testing" notice.

## 3. The waitlist API route

`src/app/api/waitlist/route.ts`, a `POST` handler on the Node.js runtime. It works in both modes. Request body: `{ "email": string, "source": string, "company": string }`.

In order:

1. If an `Origin` header is present and its host differs from the request's host, return **403**.
2. If the body is larger than 2 KB or is not JSON, return **400**.
3. If `company` is non-empty, it's a bot. Return **200** `{ "ok": true }` and save nothing.
4. Email: trim and lowercase it. Require 3–254 characters matching `^[^\s@]+@[^\s@]+\.[^\s@]+$`. Otherwise return **400** `{ "error": "invalid_email" }`.
5. Source: keep it if it matches `^[a-z0-9-]{1,40}$`, otherwise use `unknown`.
6. Environment: the same rule as the mode read.
7. Insert, using exactly this shape:

   ```sql
   insert into waitlist.signups (email, source, environment) values ($1, $2, $3) on conflict do nothing
   ```

   The role may only insert those three columns. An `on conflict` with a conflict target, or `returning`, needs read access it does not have and will fail.
8. Return **200** `{ "ok": true }`. New and repeat signups get the identical response, so the form cannot reveal whether an address is on the list.

Errors:

- Database variables missing: **503** `{ "error": "unavailable" }`.
- Database error: **500** `{ "error": "unavailable" }`. Log only the Postgres error code.

Every response sets `Cache-Control: no-store`.

For local work without the database: when `NODE_ENV !== "production"` and `WAITLIST_DRY_RUN=1`, skip the insert and return 200. This must have no effect in production builds.

## 4. The `/4dm1n` admin page

`src/app/4dm1n/page.tsx` with server actions in `src/app/4dm1n/actions.ts`. It is a plain page, styled like the `/account` pages: no WebGL, dot field, or motion.

**Never put the admin password in code, tests, fixtures, comments, or the pull request.** The site only ever sees a hash.

### Sign in

- When signed out, show one password field and a **Sign in** button.
- `ADMIN_PASSWORD_HASH` has the form `scrypt:N:r:p:<salt>:<hash>`, salt and hash in base64url, key length 64. Verify with `crypto.scrypt` and `crypto.timingSafeEqual`.
- On a wrong password, wait about one second, then show **Wrong password.** Do not say anything more specific.
- On success, set a cookie:
  - name `morphic_admin`, value `<expiresAtMs>.<HMAC-SHA256 of "admin:<expiresAtMs>" with ADMIN_SESSION_SECRET>`;
  - `HttpOnly`, `Secure` in production, `SameSite=Strict`, `Path=/4dm1n`, 8-hour expiry.
- Reject a cookie whose signature doesn't match or that has expired. Compare signatures in constant time.
- If `ADMIN_PASSWORD_HASH` or `ADMIN_SESSION_SECRET` is missing, show **Admin is not configured** and accept no sign-in.

### Signed in

- **Waitlist mode**, a switch showing the current state of this environment's row, read directly with no cache.
- Which environment this is: **Production**, **Preview**, or **Local**. Flipping on a preview affects only previews.
- When it was last changed (`updated_at`).
- A link to open the site in a new tab, and **Sign out**, which clears the cookie.

### Flipping the switch

The flip is a server action. It must:

1. Check the admin cookie.
2. Ask for confirmation in the UI first: **Turn waitlist mode on for Production?** or **…off for Production?**
3. Run:

   ```sql
   update site.modes set waitlist_enabled = $1, updated_at = now() where environment = $2
   ```

4. Call `revalidateTag("site-mode", { expire: 0 })`, so the next page load shows the new mode.
5. Show the new state.

If the database can't be reached, show **Couldn't reach the database. Nothing changed.**

### Keep it out of sight

- Add `robots: { index: false, follow: false }` metadata.
- Leave it out of `sitemap.ts` and `robots.ts`. Listing it in `robots.txt` would advertise it.
- Add no link to it anywhere on the site.
- Leave `src/proxy.ts` alone; its matcher covers only `/account`.

## Configuration

- Add these to `.env.example`, each empty with a one-line comment: `LANDING_DATABASE_URL`, `LANDING_DATABASE_CA`, `ADMIN_PASSWORD_HASH`, `ADMIN_SESSION_SECRET`, `SITE_MODE_FALLBACK` (comment: `normal` or `waitlist`), and `WAITLIST_DRY_RUN`.
- Do not create or commit `.env.local`.
- Add a short script, `scripts/admin-password-hash.mjs`, that reads a password from standard input without echoing it and prints an `ADMIN_PASSWORD_HASH` value in the format above. It is for changing the password later. Do not run it with a real password.

## Out of scope

- `scripts/preflight.mjs` still requires the Chrome Web Store URL and `MORPHIC_API_URL`. Leave it.
- The pricing tile shows "Pricing is temporarily unavailable" without a deployed Morphic API, in both modes. Leave that.
- No confirmation email, double opt-in, or email provider.
- No list of signups in `/4dm1n`. Emails are read in the Supabase dashboard.
- No changes to the `morphic` repository, Supabase, or Vercel settings.

## Check before finishing

- `npm run typecheck` and `npm run build` pass.
- No client bundle contains `pg`, `LANDING_DATABASE_URL`, `LANDING_DATABASE_CA`, `ADMIN_PASSWORD_HASH`, or `ADMIN_SESSION_SECRET`.
- **Normal mode.** With `SITE_MODE_FALLBACK=normal` and no database variables, `npm run dev`:
  - The homepage, nav, dock, pricing, footer, page headers, and mobile "Get the link" look and behave exactly as on `main`, including **Manage account**.
  - The only visible difference is the new Waitlist section on `/privacy`.
- **Waitlist mode.** With `SITE_MODE_FALLBACK=waitlist`, `WAITLIST_DRY_RUN=1`, and no database variables:
  - Every replaced button opens the dialog, with the right `source` in the request.
  - The hero form and the dialog both reach the success screen.
  - A bad email shows the inline error.
  - A filled-in honeypot returns success without an insert.
  - With reduced motion on, there is no confetti.
  - No "Add to Chrome", "Get Morphic", "Now on the Chrome Web Store", "Get the link", or "Manage account" text remains on the homepage, `/privacy`, or `/terms`.
- **Admin.** Without database variables, `/4dm1n`:
  - signs in and out with a password hashed by `scripts/admin-password-hash.mjs`, using a throwaway test password;
  - rejects a wrong password and a tampered cookie;
  - shows the database error rather than crashing when flipped;
  - is absent from `sitemap.xml` and `robots.txt`.
- **Keyboard only.** In the waitlist dialog and on `/4dm1n`: open, type, submit, and close. Escape closes the dialog, and focus returns to the button that opened it.

Work on a new branch and open a pull request against `main`. Do not push to `main` directly. In the pull request description:

- list every file changed;
- say that both modes ship and **off** is the default;
- say that `LANDING_DATABASE_URL`, `LANDING_DATABASE_CA`, `ADMIN_PASSWORD_HASH`, and `ADMIN_SESSION_SECRET` must be set in Vercel for signups and `/4dm1n` to work.
