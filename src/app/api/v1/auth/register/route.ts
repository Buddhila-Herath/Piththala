import { json, readJson, route } from "@/lib/http";
import { registerForm } from "@/lib/domain/identity-forms";
import { register } from "@/modules/identity/service";

export const dynamic = "force-dynamic";

/** A010 POST /auth/register: the same 202 for new and existing emails (ADR-013). */
export const POST = route(async (req) => {
  const input = registerForm.parse(await readJson(req));
  await register(input);
  return json({ accepted: true, redirect: `/${input.locale}/login` }, { status: 202 });
});
