"use client";

import { useActionState } from "react";
import { signIn, type SignInState } from "./actions";

export function SignInForm() {
  const [state, action, pending] = useActionState<SignInState, FormData>(signIn, {});
  return (
    <form action={action} className="acct-card acct-signin">
      <h1 className="acct-h1">Admin</h1>
      <div className="admin-field">
        <label htmlFor="admin-password" className="acct-hint">
          Password
        </label>
        <div className="acct-row">
          <input
            id="admin-password"
            name="password"
            type="password"
            className="acct-input"
            autoComplete="current-password"
            required
            autoFocus
            aria-invalid={state.error ? true : undefined}
            aria-describedby={state.error ? "admin-error" : undefined}
          />
          <button type="submit" className="acct-btn acct-btn-primary" disabled={pending} aria-busy={pending || undefined}>
            {pending ? "Signing in…" : "Sign in"}
          </button>
        </div>
      </div>
      {state.error && (
        <p id="admin-error" role="alert" className="acct-banner acct-banner-warn">
          {state.error}
        </p>
      )}
    </form>
  );
}
