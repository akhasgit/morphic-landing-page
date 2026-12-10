import "server-only";
import { createHmac, scrypt, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";

/**
 * /4dm1n sign-in. The site only ever sees ADMIN_PASSWORD_HASH, never the password:
 *   scrypt:N:r:p:<salt>:<hash>   (salt and hash in base64url, 64-byte key)
 * scripts/admin-password-hash.mjs makes one.
 *
 * The session is a cookie `<expiresAtMs>.<HMAC-SHA256("admin:<expiresAtMs>", ADMIN_SESSION_SECRET)>`.
 * Replacing ADMIN_SESSION_SECRET signs everyone out.
 */

export const ADMIN_COOKIE = "morphic_admin";
export const ADMIN_PATH = "/4dm1n";
export const ADMIN_SESSION_MS = 8 * 60 * 60 * 1000;

const KEY_LENGTH = 64;

type ScryptHash = { N: number; r: number; p: number; salt: Buffer; hash: Buffer };

function parseHash(value: string): ScryptHash | null {
  const parts = value.trim().split(":");
  if (parts.length !== 6 || parts[0] !== "scrypt") return null;
  const [N, r, p] = parts.slice(1, 4).map(Number);
  // Powers of two up to 2^17, and modest r/p: enough for any sane hash, bounded memory and time.
  if (!Number.isInteger(N) || N < 2 || N > 2 ** 17 || (N & (N - 1)) !== 0) return null;
  if (!Number.isInteger(r) || r < 1 || r > 32 || !Number.isInteger(p) || p < 1 || p > 16) return null;
  if (!/^[A-Za-z0-9_-]+$/.test(parts[4]) || !/^[A-Za-z0-9_-]+$/.test(parts[5])) return null;
  const salt = Buffer.from(parts[4], "base64url");
  const hash = Buffer.from(parts[5], "base64url");
  if (salt.length < 8 || hash.length !== KEY_LENGTH) return null;
  return { N, r, p, salt, hash };
}

/** Both variables present and the hash well-formed; otherwise /4dm1n accepts no sign-in. */
export function adminConfig(): { hash: ScryptHash; secret: string } | null {
  const hash = parseHash(process.env.ADMIN_PASSWORD_HASH ?? "");
  const secret = process.env.ADMIN_SESSION_SECRET ?? "";
  if (!hash || secret.length < 32) return null;
  return { hash, secret };
}

export function verifyPassword(password: string, { N, r, p, salt, hash }: ScryptHash): Promise<boolean> {
  return new Promise((resolve) => {
    scrypt(password.normalize("NFC"), salt, KEY_LENGTH, { N, r, p, maxmem: 256 * N * r + 1024 * 1024 }, (err, derived) => {
      resolve(!err && derived.length === hash.length && timingSafeEqual(derived, hash));
    });
  });
}

function signature(expiresAt: number, secret: string): string {
  return createHmac("sha256", secret).update(`admin:${expiresAt}`).digest("base64url");
}

export function createSession(secret: string, now = Date.now()): { value: string; expires: Date } {
  const expiresAt = now + ADMIN_SESSION_MS;
  return { value: `${expiresAt}.${signature(expiresAt, secret)}`, expires: new Date(expiresAt) };
}

/** A signed, unexpired cookie. Signatures are compared in constant time. */
export function isValidSession(value: string | undefined, secret: string, now = Date.now()): boolean {
  if (!value) return false;
  const match = /^(\d{13,16})\.([A-Za-z0-9_-]{43})$/.exec(value);
  if (!match) return false;
  const expiresAt = Number(match[1]);
  if (!(expiresAt > now) || expiresAt > now + ADMIN_SESSION_MS + 60_000) return false;
  const given = Buffer.from(match[2], "base64url");
  const expected = Buffer.from(signature(expiresAt, secret), "base64url");
  return given.length === expected.length && timingSafeEqual(given, expected);
}

/** True when the request carries a valid admin cookie and admin is configured. */
export async function isAdminSignedIn(): Promise<boolean> {
  const config = adminConfig();
  if (!config) return false;
  return isValidSession((await cookies()).get(ADMIN_COOKIE)?.value, config.secret);
}

export const adminCookieOptions = {
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "strict",
  path: ADMIN_PATH,
} as const;
