import { json, readJson, route } from "@/lib/http";
import { profileForm } from "@/lib/domain/identity-forms";
import { issueApiCsrfCookie, me, updateProfile, verifyApiCsrf } from "@/modules/identity/service";

export const dynamic = "force-dynamic";

/** A014 GET /me: the caller's own summary. Also hands same-origin script its CSRF token (ADR-016). */
export const GET = route(async () => {
  const body = await me();
  await issueApiCsrfCookie();
  return json(body);
});

/** A015 PATCH /me: name and language with optimistic concurrency; extra fields are ignored (B01). */
export const PATCH = route(async (req) => {
  await verifyApiCsrf();
  const input = profileForm.parse(await readJson(req));
  return json(await updateProfile(input));
});
