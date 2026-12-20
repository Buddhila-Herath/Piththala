import type { Metadata } from "next";
import { getFormatter, getLocale, getTranslations } from "next-intl/server";
import { PasswordForm } from "@/components/identity/password-form";
import { RevokeSessionButton } from "@/components/identity/session-actions";
import { Link } from "@/i18n/navigation";
import { guardPage } from "@/lib/authz/page-guard";
import { pageMetadata } from "@/lib/seo";
import { identityPolicy } from "@/modules/identity/policy";
import { currentActor, formCsrfToken, listSessions } from "@/modules/identity/service";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("auth.security");
  return pageMetadata(await getLocale(), "/account/security", t("title"));
}

type Sessions = Awaited<ReturnType<typeof listSessions>>;
type T = Awaited<ReturnType<typeof getTranslations<"auth">>>;
type When = (d: Date) => string;

function SessionList({ sessions, csrfToken, t, when }: { sessions: Sessions; csrfToken: string; t: T; when: When }) {
  return (
    <ul className="flex flex-col divide-y divide-surface-border">
      {sessions.items.map((s) => (
        <li
          key={s.id}
          data-session={s.current ? "current" : "other"}
          className="flex flex-wrap items-center justify-between gap-3 py-3"
        >
          <div className="min-w-0">
            <p className="truncate font-medium">
              {s.device ?? t("security.unknownDevice")}
              {s.current ? <span className="ml-2 text-sm text-success">{t("security.current")}</span> : null}
            </p>
            <p className="text-sm text-muted">
              {t("security.lastActive", { time: when(s.lastActive) })} ·{" "}
              {t("security.expires", { time: when(s.expires) })}
            </p>
          </div>
          {s.current ? null : (
            <RevokeSessionButton sessionId={s.id} csrfToken={csrfToken} label={t("security.revoke")} />
          )}
        </li>
      ))}
    </ul>
  );
}

function Events({ sessions, t, when }: { sessions: Sessions; t: T; when: When }) {
  return (
    <section className="surface flex flex-col gap-3 px-6 py-6" aria-labelledby="events-heading">
      <h2 id="events-heading" className="text-xl font-medium">
        {t("security.events")}
      </h2>
      {sessions.events.length === 0 ? (
        <p className="text-muted">{t("security.noEvents")}</p>
      ) : (
        <ul className="flex flex-col gap-1 text-sm">
          {sessions.events.map((e) => (
            <li key={e.id}>
              <time dateTime={e.createdAt.toISOString()}>{when(e.createdAt)}</time> ·{" "}
              {t.has(`events.${e.kind}`) ? t(`events.${e.kind}` as "events.SIGN_IN") : e.kind}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function PasswordAndMfa({ csrfToken, t }: { csrfToken: string; t: T }) {
  return (
    <div className="grid gap-6 md:grid-cols-2">
      <section className="surface flex flex-col gap-4 px-6 py-6" aria-labelledby="password-heading">
        <h2 id="password-heading" className="text-xl font-medium">
          {t("security.password")}
        </h2>
        <PasswordForm csrfToken={csrfToken} />
      </section>
      <section className="surface flex flex-col gap-3 px-6 py-6" aria-labelledby="mfa-heading">
        <h2 id="mfa-heading" className="text-xl font-medium">
          {t("security.twoFactor")}
        </h2>
        <p className="text-muted">{t("security.twoFactorPending")}</p>
      </section>
    </div>
  );
}

/** A017 Manage security, A018 View sessions, A019 Revoke session (self). No tokens are shown. */
export default async function Page() {
  guardPage(await currentActor(), identityPolicy.manageSecurity());
  const [t, format, sessions, csrfToken] = await Promise.all([
    getTranslations("auth"),
    getFormatter(),
    listSessions(),
    formCsrfToken(),
  ]);
  const when = (d: Date) => format.dateTime(d, { dateStyle: "medium", timeStyle: "short" });
  return (
    <div className="mt-8 flex flex-col gap-6">
      <header>
        <Link href="/account" className="text-sm underline">
          {t("security.back")}
        </Link>
        <h1 className="mt-2 font-display text-3xl">{t("security.title")}</h1>
      </header>
      <PasswordAndMfa csrfToken={csrfToken!} t={t} />
      <section className="surface flex flex-col gap-4 px-6 py-6" aria-labelledby="sessions-heading">
        <div>
          <h2 id="sessions-heading" className="text-xl font-medium">
            {t("security.sessions")}
          </h2>
          <p className="text-muted">{t("security.sessionsIntro")}</p>
        </div>
        <SessionList sessions={sessions} csrfToken={csrfToken!} t={t} when={when} />
      </section>
      <Events sessions={sessions} t={t} when={when} />
    </div>
  );
}
