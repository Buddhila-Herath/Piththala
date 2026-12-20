export const SURFACES = ["solid", "soft", "frosted"] as const;
export type Surface = (typeof SURFACES)[number];
export const SURFACE_COOKIE = "piththala_surface";
export const DEFAULT_SURFACE: Surface = "frosted";

export function isSurface(value: unknown): value is Surface {
  return typeof value === "string" && (SURFACES as readonly string[]).includes(value);
}
