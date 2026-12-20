import { json, readJson, route } from "@/lib/http";
import { recoverForm } from "@/lib/domain/identity-forms";
import { requestPasswordReset } from "@/modules/identity/service";

export const dynamic = "force-dynamic";

/** A013 POST /auth/recover: identical acknowledgement for known and unknown emails. */
export const POST = route(async (req) => {
  await requestPasswordReset(recoverForm.parse(await readJson(req)));
  return json({ accepted: true }, { status: 202 });
});
