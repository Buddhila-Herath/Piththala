"use client";

import { useId } from "react";
import { Menu, X } from "lucide-react";
import { NavLink } from "./nav-link";
import { useDisclosure } from "./use-disclosure";

/**
 * Small-screen navigation (11 RESP03, RESP08, UX05, A11Y03). A disclosure button, not a modal: the
 * page stays usable, Escape closes the panel and returns focus to the button, and the panel closes
 * after navigation. Labels arrive translated from the server header.
 */
export function MobileMenu({ label, links }: { label: string; links: { href: string; label: string }[] }) {
  const { open, setOpen, button, panel } = useDisclosure();
  const panelId = useId();

  return (
    <div className="md:hidden">
      <button
        ref={button}
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((v) => !v)}
        className="tap inline-flex items-center justify-center rounded-[var(--radius-inner)] hover:bg-brass-100/40"
      >
        {open ? <X aria-hidden className="size-5" /> : <Menu aria-hidden className="size-5" />}
        <span className="sr-only">{label}</span>
      </button>
      <div
        ref={panel}
        id={panelId}
        hidden={!open}
        className="surface-solid absolute inset-x-4 top-full z-50 mt-2 p-2 sm:inset-x-6"
      >
        <ul className="flex flex-col">
          {links.map((l) => (
            <li key={l.href}>
              <NavLink
                href={l.href}
                className="tap flex items-center rounded-[var(--radius-inner)] px-3 hover:bg-brass-100/40 aria-[current=page]:font-semibold"
              >
                {l.label}
              </NavLink>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
