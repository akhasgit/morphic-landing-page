"use client";

import { track } from "@/lib/analytics";
import { useUi } from "@/store/ui";

/** Waitlist mode's hero badge: the Web Store badge's styling, opening the waitlist dialog. */
export function WaitlistEyebrow() {
  const openWaitlist = useUi((s) => s.openWaitlist);
  return (
    <button
      type="button"
      className="hero-eyebrow glass"
      onClick={(e) => {
        track("waitlist_open", { source: "intro-eyebrow" });
        openWaitlist("intro-eyebrow", e.currentTarget);
      }}
    >
      <span className="live-dot" aria-hidden="true" />
      Waitlist open <span aria-hidden="true">→</span>
    </button>
  );
}
