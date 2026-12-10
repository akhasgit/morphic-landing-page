import "server-only";
import pg from "pg";

/**
 * The landing site's own Postgres connection (supabase-waitlist.md): the `landing_site` role
 * through Supabase's transaction pooler. It may only add waitlist signups and read or flip
 * `site.modes`. Shared by the mode read, /api/waitlist and the /4dm1n switch.
 *
 * TLS comes only from the `ssl` option: LANDING_DATABASE_URL carries no `sslmode`, and the
 * certificate is checked against LANDING_DATABASE_CA. Queries are plain unnamed parameterized
 * statements, which the transaction pooler supports.
 */

export type SiteEnvironment = "production" | "preview" | "development";

let pool: pg.Pool | null = null;

/** The pool, created once per server instance; null when the database isn't configured. */
export function landingDb(): pg.Pool | null {
  const connectionString = process.env.LANDING_DATABASE_URL;
  // Vercel keeps real newlines in the certificate; accept "\n"-escaped values too.
  const ca = process.env.LANDING_DATABASE_CA?.replace(/\\n/g, "\n");
  if (!connectionString || !ca) return null;
  if (!pool) {
    pool = new pg.Pool({
      connectionString,
      ssl: { ca, rejectUnauthorized: true },
      max: 1,
      idleTimeoutMillis: 10_000,
      connectionTimeoutMillis: 5_000,
    });
    // An idle connection that drops must not take the server down with it.
    pool.on("error", (e) => console.error(`[landing-db] idle connection error ${pgErrorCode(e)}`));
  }
  return pool;
}

/** The Postgres (or Node network) error code, which is all that is ever logged. */
export function pgErrorCode(e: unknown): string {
  const code = (e as { code?: unknown } | null)?.code;
  return typeof code === "string" && /^[A-Z0-9_]{1,32}$/i.test(code) ? code : "unknown";
}

/** Which `site.modes` row and `waitlist.signups.environment` this deployment uses. */
export function siteEnvironment(): SiteEnvironment {
  const env = process.env.VERCEL_ENV;
  return env === "production" || env === "preview" ? env : "development";
}
