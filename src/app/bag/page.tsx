import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";
import { ComingSoon } from "@/components/coming-soon";
import { pageMetadata } from "@/lib/seo";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations();
  return pageMetadata(await getLocale(), "/bag", t("nav.bag"));
}

export default function Page() {
  return <ComingSoon titleKey="nav.bag" milestone={4} />;
}
