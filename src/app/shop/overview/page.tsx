import { ComingSoon } from "@/components/coming-soon";
import { guardPage } from "@/lib/authz/page-guard";
import { currentActor } from "@/modules/identity/service";

export default async function Page() {
  // Workspace entry needs a shop membership; each shop action is still checked per shop (spec p.2).
  guardPage(await currentActor(), { scope: "member" });
  return <ComingSoon titleKey="workspace.shop" milestone={2} />;
}
