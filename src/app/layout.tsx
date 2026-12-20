import type { Metadata } from "next";
import { Fraunces, Noto_Sans, Noto_Sans_Sinhala, Noto_Sans_Tamil } from "next/font/google";
import { cookies } from "next/headers";
import { NextIntlClientProvider } from "next-intl";
import { getLocale, getMessages, getTranslations } from "next-intl/server";
import { DEFAULT_SURFACE, isSurface, SURFACE_COOKIE } from "@/lib/preferences";
import { SiteHeader } from "@/components/site-header";
import { siteOrigin } from "@/lib/seo";
import "./globals.css";

// Script-compatible fonts for English, Sinhala and Tamil (spec p.3), self-hosted at build time.
const notoSans = Noto_Sans({ variable: "--font-noto-sans", subsets: ["latin"], display: "swap" });
const notoSinhala = Noto_Sans_Sinhala({ variable: "--font-noto-sinhala", subsets: ["sinhala"], display: "swap" });
const notoTamil = Noto_Sans_Tamil({ variable: "--font-noto-tamil", subsets: ["tamil"], display: "swap" });
const fraunces = Fraunces({ variable: "--font-fraunces", subsets: ["latin"], display: "swap" });

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("meta");
  const locale = await getLocale();
  // 10 SEO03/SEO13: absolute canonical and Open Graph URLs resolve against APP_URL.
  return {
    metadataBase: new URL(siteOrigin()),
    title: { default: t("title"), template: "%s · Piththala" },
    description: t("description"),
    openGraph: {
      siteName: "Piththala",
      type: "website",
      locale: { en: "en_LK", si: "si_LK", ta: "ta_LK" }[locale] ?? "en_LK",
      description: t("description"),
    },
    twitter: { card: "summary" },
  };
}

export default async function RootLayout({ children }: LayoutProps<"/">) {
  const locale = await getLocale();
  const t = await getTranslations("nav");
  const stored = (await cookies()).get(SURFACE_COOKIE)?.value;
  const surface = isSurface(stored) ? stored : DEFAULT_SURFACE;
  // Email copy is rendered on the server only (ADR-018); keep it out of the client payload (04 F03).
  const clientMessages = Object.fromEntries(Object.entries(await getMessages()).filter(([ns]) => ns !== "mail"));

  return (
    <html
      lang={locale}
      data-surface={surface}
      className={`${notoSans.variable} ${notoSinhala.variable} ${notoTamil.variable} ${fraunces.variable} h-full antialiased`}
    >
      <body className="flex min-h-full flex-col">
        <NextIntlClientProvider messages={clientMessages}>
          <a
            href="#main"
            className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 surface px-4 py-2"
          >
            {t("skip")}
          </a>
          <SiteHeader surface={surface} />
          <main id="main" className="mx-auto w-full max-w-6xl flex-1 px-4 pb-16 sm:px-6">
            {children}
          </main>
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
