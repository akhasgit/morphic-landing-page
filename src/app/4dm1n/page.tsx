import type { Metadata } from "next";
import Link from "next/link";
import { AppIcon } from "@/components/ui/AppIcon";
import { adminConfig, isAdminSignedIn } from "@/lib/admin-auth";
import { landingDb, pgErrorCode, siteEnvironment, type SiteEnvironment } from "@/lib/landing-db";
import { signOut } from "./actions";
import { ModeSwitch } from "./ModeSwitch";
import { SignInForm } from "./SignInForm";
import "../account/account.css";
import "./admin.css";

// Not linked anywhere, not in the sitemap or robots.txt (listing it there would advertise it).
export const metadata: Metadata = {
  title: "Admin — Morphic",
  robots: { index: false, follow: false },
};

const ENVIRONMENT_LABEL: Record<SiteEnvironment, string> = { production: "Production", preview: "Preview", development: "Local" };
const ENVIRONMENT_NOTE: Record<SiteEnvironment, string> = {
  production: "This switch changes only the live site. Previews and local copies have their own.",
  preview: "This switch changes only preview deployments, never Production.",
  development: "This switch changes only local copies of the site (next dev), never Production or previews.",
};

/** This environment's row, read directly with no cache; null when the database can't be read. */
async function readMode(): Promise<{ enabled: boolean; updatedAt: Date } | null> {
  const db = landingDb();
  if (!db) return null;
  try {
    const { rows } = await db.query<{ waitlist_enabled: boolean; updated_at: Date }>(
      "select waitlist_enabled, updated_at from site.modes where environment = $1",
      [siteEnvironment()],
    );
    return rows[0] ? { enabled: rows[0].waitlist_enabled, updatedAt: rows[0].updated_at } : null;
  } catch (e) {
    console.error(`[4dm1n] read failed ${pgErrorCode(e)}`);
    return null;
  }
}

const formatTime = (d: Date) =>
  `${new Intl.DateTimeFormat("en-US", { dateStyle: "medium", timeStyle: "short", timeZone: "UTC" }).format(d)} UTC`;

export default async function AdminPage() {
  const configured = adminConfig() !== null;
  const signedIn = configured && (await isAdminSignedIn());
  return (
    <div className="acct" data-theme="light">
      <header className="acct-head">
        <Link href="/" className="acct-logo" aria-label="Morphic home">
          <AppIcon size={26} />
          <span>Morphic</span>
        </Link>
        {signedIn && (
          <form action={signOut}>
            <button type="submit" className="acct-btn acct-btn-ghost">
              Sign out
            </button>
          </form>
        )}
      </header>
      <main className="acct-main">
        {!configured ? (
          <section className="acct-card acct-signin">
            <h1 className="acct-h1">Admin is not configured</h1>
            <p className="acct-sub">Set ADMIN_PASSWORD_HASH and ADMIN_SESSION_SECRET for this deployment.</p>
          </section>
        ) : !signedIn ? (
          <SignInForm />
        ) : (
          <Dashboard />
        )}
      </main>
    </div>
  );
}

async function Dashboard() {
  const environment = siteEnvironment();
  const label = ENVIRONMENT_LABEL[environment];
  const mode = await readMode();
  return (
    <>
      <h1 className="acct-h1">Site mode</h1>
      {!mode && (
        <div className="acct-banner acct-banner-warn" role="alert">
          Couldn&rsquo;t reach the database, so the current state is unknown.
        </div>
      )}
      <section className="acct-card">
        <div className="acct-card-head">
          <h2 id="waitlist-mode-label">Waitlist mode</h2>
          <span className="acct-badge">{label}</span>
        </div>
        <ModeSwitch enabled={mode?.enabled ?? null} environmentLabel={label} />
        <p className="acct-hint">{mode ? <>Last changed {formatTime(mode.updatedAt)}.</> : "Last changed: unknown."}</p>
        <p className="acct-hint">{ENVIRONMENT_NOTE[environment]}</p>
      </section>
      <section className="acct-card">
        <h2>The site</h2>
        <p className="acct-hint">Off shows today&rsquo;s site. On swaps every install and plan button for Join the waitlist. Signups are kept either way.</p>
        <a href="/" target="_blank" rel="noopener" className="acct-btn">
          Open the site in a new tab <span aria-hidden="true">↗</span>
        </a>
      </section>
    </>
  );
}
