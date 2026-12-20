import type { ReactNode } from "react";

/** Narrow card for identity pages (spec p.3 surfaces). One h1 per page (11 A11Y). */
export function AuthCard({ title, intro, children }: { title: string; intro?: string; children: ReactNode }) {
  return (
    <section
      className="surface mx-auto mt-8 flex w-full max-w-md flex-col gap-5 px-6 py-8"
      aria-labelledby="auth-title"
    >
      <header className="flex flex-col gap-1">
        <h1 id="auth-title" className="font-display text-3xl">
          {title}
        </h1>
        {intro ? <p className="text-muted">{intro}</p> : null}
      </header>
      {children}
    </section>
  );
}

/** Confirmation panel shown after a request whose outcome must not reveal account existence. */
export function SentPanel({ title, body }: { title: string; body: string }) {
  return (
    <div role="status" className="flex flex-col gap-2">
      <h2 className="text-xl font-medium">{title}</h2>
      <p>{body}</p>
    </div>
  );
}
