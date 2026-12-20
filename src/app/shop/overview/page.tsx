import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";
import { ComingSoon } from "@/components/coming-soon";
import { pageMetadata } from "@/lib/seo";
import { guardPage } from "@/lib/authz/page-guard";
import { currentActor } from "@/modules/identity/service";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations();
  return pageMetadata(await getLocale(), "/shop/overview", t("workspace.shop"));
}

export default async function Page() {
  // Workspace entry needs a shop membership; each shop action is still checked per shop (spec p.2).
  guardPage(await currentActor(), { scope: "member" });
  return <ComingSoon titleKey="workspace.shop" milestone={2} />;
}
