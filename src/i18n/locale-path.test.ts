import { describe, expect, it } from "vitest";
import { localizedPath, preferredLocale, splitLocalePath } from "./locale-path";
import { pageMetadata } from "@/lib/seo";

describe("SEO08 locale URLs", () => {
  it("splits a locale prefix from the route path", () => {
    expect(splitLocalePath("/si/marketplace")).toEqual({ locale: "si", rest: "/marketplace" });
    expect(splitLocalePath("/ta")).toEqual({ locale: "ta", rest: "/" });
    expect(splitLocalePath("/en/")).toEqual({ locale: "en", rest: "/" });
    expect(splitLocalePath("/en/shop/overview")).toEqual({ locale: "en", rest: "/shop/overview" });
  });

  it("treats unprefixed and look-alike paths as unprefixed", () => {
    expect(splitLocalePath("/")).toBeNull();
    expect(splitLocalePath("/marketplace")).toBeNull();
    expect(splitLocalePath("/english")).toBeNull();
    expect(splitLocalePath("/fr/marketplace")).toBeNull();
    expect(splitLocalePath("/SI/marketplace")).toBeNull();
  });

  it("prefixes route paths without a trailing slash on the home page", () => {
    expect(localizedPath("si", "/")).toBe("/si");
    expect(localizedPath("ta", "/bag")).toBe("/ta/bag");
  });

  it("prefers the saved cookie, then Accept-Language by quality, then English", () => {
    expect(preferredLocale("ta", "si,en;q=0.5")).toBe("ta");
    expect(preferredLocale(undefined, "fr-FR,si-LK;q=0.9,en;q=0.8")).toBe("si");
    expect(preferredLocale(undefined, "en;q=0.2, ta;q=0.9")).toBe("ta");
    expect(preferredLocale("de", "de,fr")).toBe("en");
    expect(preferredLocale(undefined, null)).toBe("en");
    expect(preferredLocale(undefined, "si;q=0, ta;q=abc")).toBe("en");
  });

  it("gives each page a canonical in its own language and hreflang alternates when indexable", () => {
    const home = pageMetadata("si", "/", "Home");
    expect(home.alternates?.canonical).toBe("/si");
    expect(home.alternates?.languages).toEqual({ en: "/en", si: "/si", ta: "/ta", "x-default": "/en" });
    const thin = pageMetadata("ta", "/marketplace", "Marketplace");
    expect(thin.alternates?.canonical).toBe("/ta/marketplace");
    expect(thin.alternates?.languages).toBeUndefined();
    expect(pageMetadata("xx", "/bag", "Bag").alternates?.canonical).toBe("/en/bag");
  });
});
