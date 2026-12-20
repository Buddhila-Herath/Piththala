import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { ComingSoon } from "@/components/coming-soon";
import { pageMetadata } from "@/lib/seo";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations();
  return pageMetadata("/saved", t("nav.saved"));
}

export default function Page() {
  return <ComingSoon titleKey="nav.saved" milestone={3} />;
}
