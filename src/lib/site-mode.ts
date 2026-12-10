import "server-only";
import { unstable_cache } from "next/cache";
import { connection } from "next/server";
import { cache } from "react";
import type { SiteMode } from "@/components/ui/SiteMode";
import { landingDb, pgErrorCode, siteEnvironment } from "./landing-db";

/** Cache tag for the mode read; /4dm1n expires it after a flip. */
export const SITE_MODE_TAG = "site-mode";

class NotConfigured extends Error {
  code = "not_configured";
}

/**
 * The cached read. It throws on any failure, and unstable_cache never stores a thrown error,
 * so a failed read is never cached: the next request tries the database again.
 */
const readSiteMode = unstable_cache(
  async (environment: string): Promise<SiteMode> => {
    const db = landingDb();
    if (!db) throw new NotConfigured();
    const { rows } = await db.query<{ waitlist_enabled: boolean }>("select waitlist_enabled from site.modes where environment = $1", [environment]);
    if (rows.length !== 1) throw Object.assign(new Error("missing site.modes row"), { code: "no_row" });
    return rows[0].waitlist_enabled ? "waitlist" : "normal";
  },
  ["site-mode"],
  { tags: [SITE_MODE_TAG], revalidate: 60 },
);

let loggedNotConfigured = false;

/**
 * This deployment's site mode: "normal" (today's site) or "waitlist".
 *
 * Rendering waits for a real request (`connection()`), so no page is prerendered with a mode
 * baked in. Within one request every caller gets the same answer (React `cache`).
 * If the database can't be read, it falls back to SITE_MODE_FALLBACK, which is "normal" unless
 * set to "waitlist".
 */
export const getSiteMode = cache(async (): Promise<SiteMode> => {
  await connection();
  try {
    return await readSiteMode(siteEnvironment());
  } catch (e) {
    if (e instanceof NotConfigured) {
      if (!loggedNotConfigured) console.warn("[site-mode] database not configured; using SITE_MODE_FALLBACK");
      loggedNotConfigured = true;
    } else {
      console.error(`[site-mode] read failed ${pgErrorCode(e)}`);
    }
    return process.env.SITE_MODE_FALLBACK === "waitlist" ? "waitlist" : "normal";
  }
});
