"use client";

import { useTransition } from "react";

export function SignInForm({ action, labels, describedBy }: {
  action: () => Promise<void>;
  labels: { discord: string; signingIn: string };
  describedBy?: string;
}) {
  const [pending, startTransition] = useTransition();
  return (
    <form action={action} aria-busy={pending} onSubmit={(event) => {
      event.preventDefault();
      startTransition(async () => { await action(); });
    }}>
      <button className="auth-button" type="submit" disabled={pending}
        aria-describedby={describedBy}>
        {pending ? labels.signingIn : labels.discord}<span aria-hidden="true">↗</span>
      </button>
    </form>
  );
}
