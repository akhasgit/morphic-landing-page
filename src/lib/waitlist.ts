// Client side of the waitlist: one POST to /api/waitlist, shared by the hero form and the dialog.
// The email address is sent only to our own route, never to analytics.
import { track } from "./analytics";

export const WAITLIST_ERRORS = {
  invalid: "Enter a valid email address.",
  unavailable: "Couldn’t add you right now. Try again in a moment.",
} as const;

export type WaitlistResult = { ok: true } | { ok: false; status: number; message: string };

export async function joinWaitlist({ email, source, company }: { email: string; source: string; company: string }): Promise<WaitlistResult> {
  track("waitlist_submit", { source });
  let status = 0;
  try {
    const res = await fetch("/api/waitlist", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, source, company }),
    });
    status = res.status;
    if (res.ok) {
      track("waitlist_success", { source });
      return { ok: true };
    }
  } catch {
    // network failure: status stays 0
  }
  track("waitlist_error", { source, status });
  return { ok: false, status, message: status === 400 ? WAITLIST_ERRORS.invalid : WAITLIST_ERRORS.unavailable };
}
