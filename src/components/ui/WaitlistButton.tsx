"use client";

import { track } from "@/lib/analytics";
import { useUi } from "@/store/ui";
import type { InstallButtonProps } from "./InstallButton";

/**
 * Waitlist mode's stand-in for InstallButton: the same look, opening the waitlist dialog with
 * `source = tile`. Same label on every device; no browser detection.
 */
export function WaitlistButton({ tile, size = "lg", variant = "primary", short, sweep, className = "", style, icon, onPointerEnter }: InstallButtonProps) {
  const openWaitlist = useUi((s) => s.openWaitlist);
  return (
    <button
      type="button"
      className={`btn btn-${variant} btn-${size} ${sweep ? "btn-sweep" : ""} ${className}`}
      style={style}
      onPointerEnter={onPointerEnter}
      onClick={(e) => {
        track("waitlist_open", { source: tile });
        openWaitlist(tile, e.currentTarget);
      }}
    >
      {icon}
      {short ? "Join waitlist" : "Join the waitlist"}
    </button>
  );
}
