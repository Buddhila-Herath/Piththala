import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";
import { ComingSoon } from "@/components/coming-soon";
import { pageMetadata } from "@/lib/seo";
import { guardPage } from "@/lib/authz/page-guard";
import { currentActor } from "@/modules/identity/service";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations();
  return pageMetadata(await getLocale(), "/account", t("nav.account"));
}

export default async function Page() {
  guardPage(await currentActor(), { scope: "self" });
  return <ComingSoon titleKey="nav.account" milestone={2} />;
}
