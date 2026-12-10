"use client";

import { LazyMotion, MotionConfig } from "motion/react";
import dynamic from "next/dynamic";
import type { ReactNode } from "react";
import { demoVideoConfigured } from "@/lib/links";
import { useOnceTrue } from "@/lib/hooks";
import { markMotionFeaturesReady, motionFeaturesReady } from "@/lib/motion-ready";
import { useUi } from "@/store/ui";
import { SiteModeProvider, type SiteMode } from "./SiteMode";
import { Toaster } from "./Toaster";

// Motion's animation/gesture/layout features arrive right after hydration, not in the landing
// bundle: <MotionFeatures> (a next/dynamic chunk) resolves the promise LazyMotion waits on.
const loadFeatures = () => motionFeaturesReady;
const MotionFeatures = dynamic(() => import("./MotionFeatures"), { ssr: false });

// Dialogs (Radix) load the first time they're opened.
const EmailSheet = dynamic(() => import("./EmailSheet").then((mod) => mod.EmailSheet), { ssr: false });
const VideoDialog = dynamic(() => import("./VideoDialog").then((mod) => mod.VideoDialog), { ssr: false });
const WaitlistDialog = dynamic(() => import("./WaitlistDialog").then((mod) => mod.WaitlistDialog), { ssr: false });

/** Client-side app shell: site mode, lazy motion features, reduced-motion support, global sheets and toasts. */
export function Providers({ children, mode }: { children: ReactNode; mode: SiteMode }) {
  // Nothing opens the email sheet in waitlist mode, so it never mounts there.
  const showEmail = useOnceTrue(useUi((s) => s.emailOpen));
  const showVideo = useOnceTrue(useUi((s) => s.videoOpen));
  const showWaitlist = useOnceTrue(useUi((s) => s.waitlistOpen));
  return (
    <SiteModeProvider mode={mode}>
      <LazyMotion features={loadFeatures}>
        <MotionConfig reducedMotion="user">
          {children}
          <MotionFeatures onLoad={markMotionFeaturesReady} />
          {showEmail && <EmailSheet />}
          {showVideo && demoVideoConfigured && <VideoDialog />}
          {showWaitlist && <WaitlistDialog />}
          <Toaster />
        </MotionConfig>
      </LazyMotion>
    </SiteModeProvider>
  );
}
