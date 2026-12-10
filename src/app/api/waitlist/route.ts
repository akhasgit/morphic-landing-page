import { landingDb, pgErrorCode, siteEnvironment } from "@/lib/landing-db";

// Waitlist signups (supabase-waitlist.md). Works in both site modes. The landing_site role may
// only INSERT (email, source, environment): no reads, so no conflict target and no RETURNING.
export const runtime = "nodejs";

const MAX_BODY_BYTES = 2048;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const SOURCE = /^[a-z0-9-]{1,40}$/;
const INSERT = "insert into waitlist.signups (email, source, environment) values ($1, $2, $3) on conflict do nothing";

function reply(status: number, body: Record<string, unknown>) {
  return Response.json(body, { status, headers: { "Cache-Control": "no-store" } });
}

/** Reads at most `limit` bytes; null if the body is larger. */
async function readCapped(request: Request, limit: number): Promise<string | null> {
  const declared = Number(request.headers.get("content-length"));
  if (Number.isFinite(declared) && declared > limit) return null;
  if (!request.body) return "";
  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > limit) {
      await reader.cancel().catch(() => {});
      return null;
    }
    chunks.push(value);
  }
  return Buffer.concat(chunks).toString("utf8");
}

export async function POST(request: Request) {
  // 1. Cross-site posts are refused. (Same-origin and server-side callers pass.)
  const origin = request.headers.get("origin");
  if (origin) {
    const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host") ?? new URL(request.url).host;
    let originHost: string | null = null;
    try {
      originHost = new URL(origin).host;
    } catch {
      // "null" or malformed
    }
    if (originHost !== host) return reply(403, { error: "forbidden" });
  }

  // 2. At most 2 KB of JSON.
  const raw = await readCapped(request, MAX_BODY_BYTES);
  if (raw === null) return reply(400, { error: "invalid_request" });
  let body: unknown;
  try {
    body = JSON.parse(raw);
  } catch {
    return reply(400, { error: "invalid_request" });
  }
  if (typeof body !== "object" || body === null || Array.isArray(body)) return reply(400, { error: "invalid_request" });
  const { email, source, company } = body as { email?: unknown; source?: unknown; company?: unknown };

  // 3. The hidden "company" field is only ever filled in by bots: pretend it worked.
  if (typeof company === "string" && company.trim() !== "") return reply(200, { ok: true });

  // 4. Email, trimmed and lowercased (the table's check constraint expects exactly this).
  const normalized = typeof email === "string" ? email.trim().toLowerCase() : "";
  if (normalized.length < 3 || normalized.length > 254 || !EMAIL.test(normalized)) return reply(400, { error: "invalid_email" });

  // 5–6. Which button, and which environment's list.
  const cleanSource = typeof source === "string" && SOURCE.test(source) ? source : "unknown";
  const environment = siteEnvironment();

  // Local work without a database: WAITLIST_DRY_RUN=1 skips the insert. Never in production builds.
  if (process.env.NODE_ENV !== "production" && process.env.WAITLIST_DRY_RUN === "1") return reply(200, { ok: true });

  const db = landingDb();
  if (!db) return reply(503, { error: "unavailable" });

  // 7–8. New and repeat signups get the same answer, so the form can't reveal who is on the list.
  try {
    await db.query(INSERT, [normalized, cleanSource, environment]);
  } catch (e) {
    const code = pgErrorCode(e);
    console.error(`[waitlist] insert failed ${code}`);
    // 23514: the database's own email check disagreed with ours (e.g. unusual Unicode case folding).
    if (code === "23514") return reply(400, { error: "invalid_email" });
    return reply(500, { error: "unavailable" });
  }
  return reply(200, { ok: true });
}
