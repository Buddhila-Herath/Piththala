"use client";

import { useEffect, useId, useRef, useState } from "react";
import { usePathname } from "@/i18n/navigation";
import { Menu, X } from "lucide-react";
import { NavLink } from "./nav-link";

/**
 * Small-screen navigation (11 RESP03, RESP08, UX05, A11Y03). A disclosure button, not a modal: the
 * page stays usable, Escape closes the panel and returns focus to the button, and the panel closes
 * after navigation. Labels arrive translated from the server header.
 */
export function MobileMenu({ label, links }: { label: string; links: { href: string; label: string }[] }) {
  const [open, setOpen] = useState(false);
  const button = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const panelId = useId();
  const pathname = usePathname();

  // Close after navigation (render-time state adjustment rather than an effect).
  const [lastPath, setLastPath] = useState(pathname);
  if (pathname !== lastPath) {
    setLastPath(pathname);
    setOpen(false);
  }

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      setOpen(false);
      button.current?.focus();
    };
    const onPointer = (e: PointerEvent) => {
      const target = e.target as Node;
      if (!panel.current?.contains(target) && !button.current?.contains(target)) setOpen(false);
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onPointer);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onPointer);
    };
  }, [open]);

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
