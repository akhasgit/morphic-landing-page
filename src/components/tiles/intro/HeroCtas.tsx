"use client";

import { Play } from "lucide-react";
import { useId, useRef, useState, type FormEvent } from "react";
import { dotBus } from "@/components/dotfield/bus";
import { InstallButton } from "@/components/ui/InstallButton";
import { useSiteMode } from "@/components/ui/SiteMode";
import { Honeypot, Spinner } from "@/components/ui/WaitlistFields";
import { track } from "@/lib/analytics";
import { demoVideoConfigured } from "@/lib/links";
import { joinWaitlist } from "@/lib/waitlist";
import { useUi } from "@/store/ui";
import "@/components/ui/waitlist.css";

/**
 * Primary install CTA (brand sweep + dot-field shockwave on hover) and the demo video button.
 * Below 1024px the primary CTA hides (the dock carries it); `data-secondary` keeps the row
 * when the demo button is there.
 */
export function HeroCtas() {
  const setVideoOpen = useUi((s) => s.setVideoOpen);
  const mode = useSiteMode();
  return (
    <div className="hero-ctas" data-secondary={demoVideoConfigured || undefined}>
      {mode === "waitlist" ? (
        <HeroWaitlistForm />
      ) : (
        <InstallButton
          tile="intro"
          size="lg"
          sweep
          className="hero-cta"
          onPointerEnter={(e) => e.pointerType === "mouse" && dotBus.shockwaveFrom(e.currentTarget, 0.55)}
        />
      )}
      {demoVideoConfigured && (
        <button
          type="button"
          className="btn btn-ghost btn-lg"
          onClick={() => {
            track("video_open");
            setVideoOpen(true);
          }}
        >
          <Play size={16} fill="currentColor" aria-hidden="true" /> Watch the 60s demo
        </button>
      )}
    </div>
  );
}

/**
 * Waitlist mode: email + Join the waitlist inline (source "intro"). On success it opens the
 * dialog straight on its success screen, so the confetti and tick always appear in one place.
 */
function HeroWaitlistForm() {
  const showWaitlistSuccess = useUi((s) => s.showWaitlistSuccess);
  const [email, setEmail] = useState("");
  const [company, setCompany] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const submitRef = useRef<HTMLButtonElement>(null);
  const emailId = useId();
  const errorId = useId();

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (sending) return;
    setSending(true);
    setError("");
    const result = await joinWaitlist({ email, source: "intro", company });
    setSending(false);
    if (result.ok) {
      setEmail("");
      showWaitlistSuccess(submitRef.current);
    } else {
      setError(result.message);
    }
  }

  return (
    <form className="hero-waitlist" onSubmit={submit} noValidate>
      <div className="hero-waitlist-row">
        <label htmlFor={emailId} className="sr-only">
          Email
        </label>
        <input
          id={emailId}
          name="email"
          type="email"
          autoComplete="email"
          inputMode="email"
          required
          maxLength={254}
          placeholder="Your email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? errorId : undefined}
          className="waitlist-input"
        />
        <button
          ref={submitRef}
          type="submit"
          className="btn btn-primary btn-lg btn-sweep hero-cta"
          disabled={sending}
          aria-busy={sending || undefined}
          onPointerEnter={(e) => e.pointerType === "mouse" && dotBus.shockwaveFrom(e.currentTarget, 0.55)}
        >
          {sending && <Spinner />}
          Join the waitlist
        </button>
      </div>
      <Honeypot value={company} onChange={setCompany} />
      {error && (
        <p id={errorId} role="alert" className="hero-waitlist-error">
          {error}
        </p>
      )}
    </form>
  );
}
