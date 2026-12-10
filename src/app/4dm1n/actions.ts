"use server";

import { refresh, revalidateTag } from "next/cache";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { ADMIN_COOKIE, ADMIN_PATH, adminConfig, adminCookieOptions, createSession, isAdminSignedIn, verifyPassword } from "@/lib/admin-auth";
import { landingDb, pgErrorCode, siteEnvironment } from "@/lib/landing-db";
import { SITE_MODE_TAG } from "@/lib/site-mode";

export type SignInState = { error?: string };
export type SwitchState = { ok: true; enabled: boolean } | { ok: false; error: string } | null;

const UNREACHABLE = "Couldn’t reach the database. Nothing changed.";
const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export async function signIn(_prev: SignInState, formData: FormData): Promise<SignInState> {
  const config = adminConfig();
  if (!config) return { error: "Admin is not configured" };
  const password = formData.get("password");
  const ok = typeof password === "string" && password.length > 0 && password.length <= 512 && (await verifyPassword(password, config.hash));
  if (!ok) {
    // Slow down guessing a little; the Vercel Firewall rate limit does the rest.
    await sleep(1000);
    return { error: "Wrong password." };
  }
  const session = createSession(config.secret);
  (await cookies()).set(ADMIN_COOKIE, session.value, { ...adminCookieOptions, expires: session.expires });
  redirect(ADMIN_PATH);
}

export async function signOut(): Promise<void> {
  (await cookies()).set(ADMIN_COOKIE, "", { ...adminCookieOptions, maxAge: 0 });
  redirect(ADMIN_PATH);
}

/** Flips this environment's row in site.modes, then expires the cached mode so the next page load shows it. */
export async function setWaitlistMode(_prev: SwitchState, formData: FormData): Promise<SwitchState> {
  if (!(await isAdminSignedIn())) redirect(ADMIN_PATH);
  const enabled = formData.get("enabled") === "true";
  const db = landingDb();
  if (!db) return { ok: false, error: UNREACHABLE };
  try {
    const { rowCount } = await db.query("update site.modes set waitlist_enabled = $1, updated_at = now() where environment = $2", [enabled, siteEnvironment()]);
    if (rowCount !== 1) return { ok: false, error: "This environment has no switch row in site.modes. Nothing changed." };
  } catch (e) {
    console.error(`[4dm1n] switch failed ${pgErrorCode(e)}`);
    return { ok: false, error: UNREACHABLE };
  }
  revalidateTag(SITE_MODE_TAG, { expire: 0 });
  refresh();
  return { ok: true, enabled };
}
