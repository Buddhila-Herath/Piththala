import { ComingSoon } from "@/components/coming-soon";
import { guardPage } from "@/lib/authz/page-guard";
import { currentActor } from "@/modules/identity/service";

export default async function Page() {
  // Platform staff need the overview grant and MFA (spec p.2); MFA ships in M2, so this stays closed.
  guardPage(await currentActor(), { scope: "platform", grant: "overview" });
  return <ComingSoon titleKey="workspace.admin" milestone={2} />;
}
