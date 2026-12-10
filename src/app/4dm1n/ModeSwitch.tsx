"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { setWaitlistMode, type SwitchState } from "./actions";

/**
 * The waitlist switch. Every flip asks first ("Turn waitlist mode on for Production?"), then
 * runs the server action. `enabled` is null when the current state couldn't be read; the flip
 * is still offered so the database error shows instead of a dead control.
 */
export function ModeSwitch({ enabled, environmentLabel }: { enabled: boolean | null; environmentLabel: string }) {
  const [state, action, pending] = useActionState<SwitchState, FormData>(setWaitlistMode, null);
  const [target, setTarget] = useState<boolean | null>(null);
  const switchRef = useRef<HTMLButtonElement>(null);
  const confirmRef = useRef<HTMLButtonElement>(null);
  const resultRef = useRef<HTMLDivElement>(null);

  // A finished flip (either way) closes the confirmation and moves focus to the result.
  useEffect(() => {
    if (!state) return;
    setTarget(null);
    resultRef.current?.focus();
  }, [state]);
  useEffect(() => {
    if (target !== null) confirmRef.current?.focus();
  }, [target]);

  const cancel = () => {
    setTarget(null);
    switchRef.current?.focus();
  };

  return (
    <div className="admin-switch-block">
      <div className="admin-switch-row">
        {enabled === null ? (
          <>
            <span className="admin-state">Unknown</span>
            <button type="button" className="acct-btn" onClick={() => setTarget(true)} disabled={pending}>
              Turn on…
            </button>
            <button type="button" className="acct-btn" onClick={() => setTarget(false)} disabled={pending}>
              Turn off…
            </button>
          </>
        ) : (
          <>
            <button
              ref={switchRef}
              type="button"
              role="switch"
              aria-checked={enabled}
              aria-labelledby="waitlist-mode-label"
              className="admin-switch"
              onClick={() => setTarget(!enabled)}
              disabled={pending}
            >
              <span className="admin-switch-thumb" aria-hidden="true" />
            </button>
            <span className="admin-state" aria-hidden="true">
              {enabled ? "On" : "Off"}
            </span>
          </>
        )}
      </div>

      {target !== null && (
        <form
          action={action}
          className="admin-confirm"
          onKeyDown={(e) => {
            if (e.key === "Escape") cancel();
          }}
        >
          <input type="hidden" name="enabled" value={String(target)} />
          <p className="acct-line" id="admin-confirm-question">
            Turn waitlist mode {target ? "on" : "off"} for {environmentLabel}?
          </p>
          <div className="acct-row">
            <button ref={confirmRef} type="submit" className="acct-btn acct-btn-primary" disabled={pending} aria-describedby="admin-confirm-question">
              {pending ? "Saving…" : target ? "Turn on" : "Turn off"}
            </button>
            <button type="button" className="acct-btn" onClick={cancel} disabled={pending}>
              Cancel
            </button>
          </div>
        </form>
      )}

      <div ref={resultRef} tabIndex={-1} className="admin-result">
        {state?.ok === false && (
          <p className="acct-banner acct-banner-warn" role="alert">
            {state.error}
          </p>
        )}
        {state?.ok && (
          <p className="acct-banner acct-banner-ok" role="status">
            Waitlist mode is now {state.enabled ? "on" : "off"} for {environmentLabel}.
          </p>
        )}
      </div>
    </div>
  );
}
