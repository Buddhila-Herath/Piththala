import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { ComingSoon } from "@/components/coming-soon";
import { pageMetadata } from "@/lib/seo";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations();
  return pageMetadata("/makers", t("nav.makers"));
}

export default function Page() {
  return <ComingSoon titleKey="nav.makers" milestone={3} />;
}
