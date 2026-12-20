import { z } from "zod";
import { LOCALES } from "./values";

/** Wire primitives (spec p.19). */
export const wire = {
  uuid: z.uuid(),
  timestamp: z.iso.datetime({ offset: true }),
  date: z.iso.date(),
  email: z.email(),
  url: z.url(),
  text: z.string().trim(),
  nonNegativeInt: z.number().int().min(0),
  positiveInt: z.number().int().positive(),
  rating: z.number().int().min(1).max(5),
  money: z.string().regex(/^\d+$/, "money must be a base-10 minor-unit string"),
  rateBps: z.number().int().min(0).max(10_000),
  locale: z.enum(LOCALES),
} as const;
