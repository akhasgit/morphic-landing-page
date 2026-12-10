"use client";

import { AnimatePresence, m as motion } from "motion/react";
import Link from "next/link";
import { Dialog } from "radix-ui";
import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import { useMediaQuery, usePrefersReducedMotion } from "@/lib/hooks";
import { joinWaitlist } from "@/lib/waitlist";
import { useUi } from "@/store/ui";
import { Honeypot, Spinner } from "./WaitlistFields";
import "./waitlist.css";

/**
 * Waitlist mode's dialog: a centered glass dialog on desktop, a bottom sheet on mobile.
 * Loaded with next/dynamic the first time it opens. Its body remounts on every open, so
 * closing always resets it to an empty form.
 */
export function WaitlistDialog() {
  const open = useUi((s) => s.waitlistOpen);
  const setOpen = useUi((s) => s.setWaitlistOpen);
  const returnFocus = useUi((s) => s.waitlistReturnFocus);
  const desktop = useMediaQuery("(min-width: 640px)", true);
  const success = useUi((s) => s.waitlistSuccess);
  const descriptionId = useId();

  return (
    <Dialog.Root open={open} onOpenChange={setOpen}>
      <AnimatePresence>
        {open && (
          <Dialog.Portal forceMount>
            <Dialog.Overlay asChild forceMount>
              <motion.div
                className="fixed inset-0 z-[90] bg-black/45 backdrop-blur-[2px]"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.2 }}
              />
            </Dialog.Overlay>
            <Dialog.Content
              asChild
              forceMount
              aria-describedby={success ? undefined : descriptionId}
              // The body focuses the email field or the success heading itself.
              onOpenAutoFocus={(e) => e.preventDefault()}
              // Focus goes back to the button (or hero form) that opened the dialog.
              onCloseAutoFocus={(e) => {
                e.preventDefault();
                if (returnFocus?.isConnected) returnFocus.focus({ preventScroll: true });
              }}
            >
              <motion.div
                data-theme="dark"
                className={
                  desktop
                    ? "glass fixed left-1/2 top-1/2 z-[91] w-[min(440px,calc(100vw-32px))] -translate-x-1/2 -translate-y-1/2 overflow-hidden rounded-[24px] text-ink"
                    : "glass fixed inset-x-2 bottom-2 z-[91] mx-auto max-h-[85dvh] max-w-[520px] overflow-hidden rounded-[24px] text-ink"
                }
                style={{
                  backgroundColor: "rgba(20,20,24,0.86)",
                  paddingBottom: desktop ? undefined : "max(16px, env(safe-area-inset-bottom))",
                }}
                initial={desktop ? { opacity: 0, scale: 0.95, y: 12 } : { y: "110%" }}
                animate={desktop ? { opacity: 1, scale: 1, y: 0 } : { y: 0 }}
                exit={desktop ? { opacity: 0, scale: 0.97, y: 8 } : { y: "110%" }}
                transition={{ type: "spring", stiffness: 380, damping: 34 }}
                drag={desktop ? false : "y"}
                dragConstraints={{ top: 0, bottom: 0 }}
                dragElastic={{ top: 0, bottom: 0.6 }}
                onDragEnd={(_, info) => {
                  if (info.offset.y > 90 || info.velocity.y > 500) setOpen(false);
                }}
              >
                {!desktop && <div className="mx-auto mt-2.5 h-1 w-10 rounded-full bg-current opacity-20" aria-hidden="true" />}
                <WaitlistBody descriptionId={descriptionId} onClose={() => setOpen(false)} />
              </motion.div>
            </Dialog.Content>
          </Dialog.Portal>
        )}
      </AnimatePresence>
    </Dialog.Root>
  );
}

function WaitlistBody({ descriptionId, onClose }: { descriptionId: string; onClose: () => void }) {
  const source = useUi((s) => s.waitlistSource);
  // Reset by openWaitlist(); set by showWaitlistSuccess() or a successful submit. Kept until the
  // next open, so the exit animation never flashes the form.
  const done = useUi((s) => s.waitlistSuccess);
  const [email, setEmail] = useState("");
  const [company, setCompany] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);
  const emailId = useId();
  const errorId = useId();

  useEffect(() => {
    if (!done) inputRef.current?.focus({ preventScroll: true });
  }, [done]);

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (sending) return;
    setSending(true);
    setError("");
    const result = await joinWaitlist({ email, source: source || "unknown", company });
    setSending(false);
    if (result.ok) useUi.setState({ waitlistSuccess: true });
    else setError(result.message);
  }

  if (done) return <WaitlistSuccess onClose={onClose} />;

  return (
    <div className="px-6 pb-6 pt-6">
      <Dialog.Title className="h3 text-[21px] text-ink">Join the Morphic waitlist</Dialog.Title>
      <p id={descriptionId} className="mt-1.5 text-[14.5px] leading-relaxed text-ink-2">
        One email when Morphic launches. Nothing else.
      </p>
      <form className="mt-5 flex flex-col gap-3" onSubmit={submit} noValidate>
        <div className="flex flex-col gap-1.5">
          <label htmlFor={emailId} className="text-[13.5px] font-medium text-ink-2">
            Email
          </label>
          <input
            ref={inputRef}
            id={emailId}
            name="email"
            type="email"
            autoComplete="email"
            inputMode="email"
            required
            maxLength={254}
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? errorId : undefined}
            placeholder="you@example.com"
            className="waitlist-input"
          />
          {error && (
            <p id={errorId} role="alert" className="text-[13.5px] text-[#fca5a5]">
              {error}
            </p>
          )}
        </div>
        <Honeypot value={company} onChange={setCompany} />
        <button type="submit" className="btn btn-primary btn-md w-full" disabled={sending} aria-busy={sending || undefined}>
          {sending && <Spinner />}
          Join the waitlist
        </button>
        <p className="text-center text-[12.5px] text-ink-3">
          By joining, you agree to our{" "}
          <Link href="/privacy" className="underline underline-offset-2 hover:text-ink" onClick={onClose}>
            Privacy policy
          </Link>
          .
        </p>
      </form>
    </div>
  );
}

const CONFETTI_COLORS = ["#2e1065", "#6d28d9", "#a78bfa", "#6366f1", "#e0e7ff", "#ffffff"];

function WaitlistSuccess({ onClose }: { onClose: () => void }) {
  // Read straight from matchMedia: right on the first render, so canvas-confetti is never even fetched.
  const reduced = usePrefersReducedMotion();
  const headingRef = useRef<HTMLHeadingElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const tickRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    headingRef.current?.focus({ preventScroll: true });
  }, []);

  // One burst from behind the tick. canvas-confetti loads only now, never with the page.
  useEffect(() => {
    if (reduced) return;
    let cancelled = false;
    let reset: (() => void) | undefined;
    // Wait for the tick to grow in first, so the burst comes from behind it.
    const ready = new Promise((resolve) => setTimeout(resolve, 150));
    Promise.all([import("canvas-confetti"), ready]).then(([{ default: confetti }]) => {
      const canvas = canvasRef.current;
      const tick = tickRef.current;
      if (cancelled || !canvas || !tick) return;
      const fire = confetti.create(canvas, { resize: true, useWorker: false });
      reset = () => fire.reset();
      const c = canvas.getBoundingClientRect();
      const t = tick.getBoundingClientRect();
      fire({
        particleCount: 130,
        spread: 100,
        startVelocity: 34,
        gravity: 0.9,
        ticks: 220,
        scalar: 0.9,
        origin: { x: (t.left + t.width / 2 - c.left) / c.width, y: (t.top + t.height / 2 - c.top) / c.height },
        colors: CONFETTI_COLORS,
        disableForReducedMotion: true,
      });
    });
    return () => {
      cancelled = true;
      reset?.();
    };
  }, [reduced]);

  return (
    <div className="relative px-6 pb-6 pt-8">
      <canvas ref={canvasRef} className="pointer-events-none absolute inset-0 z-0 size-full" aria-hidden="true" />
      <div role="status" className="relative z-10 flex flex-col items-center text-center">
        <motion.div
          ref={tickRef}
          className="grid size-[120px] place-items-center rounded-full shadow-[0_12px_40px_rgba(109,40,217,0.45)]"
          style={{ background: "var(--brand-gradient)" }}
          initial={reduced ? false : { scale: 0 }}
          animate={{ scale: 1 }}
          transition={{ type: "spring", stiffness: 260, damping: 15 }}
        >
          <svg viewBox="0 0 52 52" width={64} height={64} fill="none" stroke="#fff" strokeWidth={5} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <motion.path
              d="M14 27.5 L22.5 36 L39 17"
              initial={reduced ? false : { pathLength: 0 }}
              animate={{ pathLength: 1 }}
              transition={{ delay: 0.28, duration: 0.42, ease: "easeOut" }}
            />
          </svg>
        </motion.div>
        <Dialog.Title asChild>
          <h2 ref={headingRef} tabIndex={-1} className="h3 mt-6 text-[24px] text-ink outline-none">
            You are on the waitlist
          </h2>
        </Dialog.Title>
      </div>
      <div className="relative z-10 mt-6 flex justify-center">
        <button type="button" className="btn btn-ghost btn-md min-w-[140px]" onClick={onClose}>
          Close
        </button>
      </div>
    </div>
  );
}
