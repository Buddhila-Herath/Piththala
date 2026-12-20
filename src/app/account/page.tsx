import { ComingSoon } from "@/components/coming-soon";
import { guardPage } from "@/lib/authz/page-guard";
import { currentActor } from "@/modules/identity/service";

export default async function Page() {
  guardPage(await currentActor(), { scope: "self" });
  return <ComingSoon titleKey="nav.account" milestone={2} />;
}
