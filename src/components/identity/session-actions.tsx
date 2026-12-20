"use client";

import { useTranslations } from "next-intl";
import { useState, useTransition } from "react";
import { revokeSessionAction, signOutAction } from "@/app/actions/identity";
import { Button } from "@/components/ui/button";
import { useRouter } from "@/i18n/navigation";

/** A019: signs one device out. The server answers 404 for a session that is not the caller's. */
export function RevokeSessionButton({
  sessionId,
  csrfToken,
  label,
}: {
  sessionId: string;
  csrfToken: string;
  label: string;
}) {
  const t = useTranslations();
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  return (
    <div className="flex flex-col items-start gap-1">
      <Button
        type="button"
        variant="outline"
        disabled={pending}
        aria-busy={pending || undefined}
        onClick={() =>
          start(async () => {
            const result = await revokeSessionAction({ sessionId, csrfToken });
            if (result.ok) router.refresh();
            else setError(result.formError ?? "errors.internal");
          })
        }
      >
        {label}
      </Button>
      {error ? (
        <p role="alert" className="text-sm text-danger">
          {(t as unknown as (k: string) => string)(error)}
        </p>
      ) : null}
    </div>
  );
}

/** A016: signs out and returns home; a refresh drops any private data still rendered (F05). */
export function SignOutButton({
  csrfToken,
  label,
  className,
}: {
  csrfToken: string;
  label: string;
  className?: string;
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <Button
      type="button"
      variant="ghost"
      className={className}
      disabled={pending}
      onClick={() =>
        start(async () => {
          await signOutAction({ csrfToken });
          router.replace("/");
          router.refresh();
        })
      }
    >
      {label}
    </Button>
  );
}
