"use client";

import { useEffect, useRef } from "react";
import { Link } from "@/i18n/navigation";
import { useTranslations } from "next-intl";
import { buttonVariants } from "@/components/ui/button";

/**
 * Unexpected-error state (07 ERR02, ERR09; 11 state matrix). Shows a support reference (the Next.js
 * digest), which the server logs next to the request's traceId in src/instrumentation.ts.
 * The heading takes focus so screen readers announce the failure; no internal detail is shown.
 */
export default function ErrorPage({ error, retry }: { error: unknown; retry: () => void }) {
  const t = useTranslations("failure");
  const heading = useRef<HTMLHeadingElement>(null);
  const digest =
    typeof error === "object" && error !== null && "digest" in error
      ? String((error as { digest: unknown }).digest)
      : null;

  useEffect(() => heading.current?.focus(), []);

  return (
    <section role="alert" className="surface mt-8 flex flex-col items-start gap-3 px-6 py-10">
      <h1 ref={heading} tabIndex={-1} className="font-display text-3xl outline-none">
        {t("title")}
      </h1>
      <p className="text-muted">{t("body")}</p>
      {digest && (
        <p className="text-sm text-muted">
          {t("reference")}: <code className="select-all">{digest}</code>
        </p>
      )}
      <div className="flex flex-wrap gap-3">
        <button type="button" onClick={() => retry()} className={buttonVariants()}>
          {t("retry")}
        </button>
        <Link href="/" className={buttonVariants({ variant: "outline" })}>
          {t("home")}
        </Link>
      </div>
    </section>
  );
}
