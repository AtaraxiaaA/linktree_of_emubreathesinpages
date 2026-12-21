"use client";

import { useActionState } from "react";
import { login } from "@/app/admin/actions";

export function LoginForm() {
  const [error, submit, pending] = useActionState(login, null);
  return (
    <form action={submit}>
      <label className="field">
        <span>Password</span>
        <input name="password" type="password" autoComplete="current-password" required autoFocus aria-describedby="login-error" />
      </label>
      <p id="login-error" className="error" role="alert">{error}</p>
      <button className="primary" disabled={pending}>{pending ? "Signing in…" : "Sign in"}</button>
    </form>
  );
}
