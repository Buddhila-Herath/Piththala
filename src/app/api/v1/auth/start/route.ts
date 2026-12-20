import { json, readJson, route } from "@/lib/http";
import { returnPath, signInForm } from "@/lib/domain/identity-forms";
import { signIn } from "@/modules/identity/service";

export const dynamic = "force-dynamic";

const startInput = signInForm.extend({ returnPath });

/** A011 POST /auth/start: password sign-in; returns an internal path only (P11). */
export const POST = route(async (req) => {
  const input = startInput.parse(await readJson(req));
  const { returnPath: redirect } = await signIn(input, input.returnPath);
  return json({ redirect });
});
