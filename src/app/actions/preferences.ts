"use server";

import { cookies } from "next/headers";
import { z } from "zod";
import { LOCALE_COOKIE } from "@/i18n/config";
import { LOCALES } from "@/lib/domain/values";
import { SURFACE_COOKIE, SURFACES } from "@/lib/preferences";

/**
 * Display preferences (spec P01: language, theme and glass persist locally).
 * Inputs are allowlisted (B01); cookies hold no personal data.
 */
const ONE_YEAR = 60 * 60 * 24 * 365;
const cookieOptions = {
  path: "/",
  maxAge: ONE_YEAR,
  sameSite: "lax" as const,
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
};

export async function setLocale(value: string): Promise<void> {
  const locale = z.enum(LOCALES).parse(value);
  (await cookies()).set(LOCALE_COOKIE, locale, cookieOptions);
}

export async function setSurface(value: string): Promise<void> {
  const surface = z.enum(SURFACES).parse(value);
  (await cookies()).set(SURFACE_COOKIE, surface, cookieOptions);
}
