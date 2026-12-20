export const SURFACES = ["solid", "soft", "frosted"] as const;
export type Surface = (typeof SURFACES)[number];
export const SURFACE_COOKIE = "piththala_surface";
export const DEFAULT_SURFACE: Surface = "frosted";

export function isSurface(value: unknown): value is Surface {
  return typeof value === "string" && (SURFACES as readonly string[]).includes(value);
}

/** Preference cookies are non-sensitive display choices, kept for one year (01 CODE05). */
export const PREFERENCE_COOKIE_MAX_AGE_S = 60 * 60 * 24 * 365;

/** HttpOnly, SameSite=Lax and Secure in production, scoped to the whole site (03 A04). */
export function preferenceCookieOptions(production: boolean) {
  return {
    path: "/",
    maxAge: PREFERENCE_COOKIE_MAX_AGE_S,
    sameSite: "lax" as const,
    httpOnly: true,
    secure: production,
  };
}
