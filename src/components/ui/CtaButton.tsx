"use client";

import { InstallButton, type InstallButtonProps } from "./InstallButton";
import { useSiteMode } from "./SiteMode";
import { WaitlistButton } from "./WaitlistButton";

/** Install CTA in normal mode (InstallButton, unchanged); Join the waitlist in waitlist mode. */
export function CtaButton(props: InstallButtonProps) {
  return useSiteMode() === "waitlist" ? <WaitlistButton {...props} /> : <InstallButton {...props} />;
}
