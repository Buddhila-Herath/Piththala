import { createNavigation } from "next-intl/navigation";
import { routing } from "./routing";

/** Locale-aware Link, usePathname (prefix removed), useRouter and redirect. Use these, not next/link. */
export const { Link, usePathname, useRouter, redirect, getPathname } = createNavigation(routing);
