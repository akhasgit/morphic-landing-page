"use client";

import { createContext, useContext, type ReactNode } from "react";

/** "normal" is today's site; "waitlist" swaps every install or sign-up CTA for Join the waitlist. */
export type SiteMode = "normal" | "waitlist";

const SiteModeContext = createContext<SiteMode>("normal");

/** Hands the mode the root layout read on the server to every client component. */
export function SiteModeProvider({ mode, children }: { mode: SiteMode; children: ReactNode }) {
  return <SiteModeContext value={mode}>{children}</SiteModeContext>;
}

export function useSiteMode(): SiteMode {
  return useContext(SiteModeContext);
}
