"use client";

import { User } from "lucide-react";
import { useId } from "react";
import { SignOutButton } from "./identity/session-actions";
import { NavLink } from "./nav-link";
import { useDisclosure } from "./use-disclosure";

interface AccountMenuProps {
  label: string;
  links: { href: string; label: string }[];
  workspacesLabel: string;
  workspaces: { href: string; label: string }[];
  signOut: { label: string; csrfToken: string };
}

/**
 * Signed-in account menu (spec P01; A014, A016). Workspace entries come from server grants only
 * (ADR-017); the browser never decides what appears here.
 */
const ITEM =
  "tap flex items-center rounded-[var(--radius-inner)] px-3 hover:bg-brass-100/40 aria-[current=page]:font-semibold";

function MenuLinks({ links }: { links: { href: string; label: string }[] }) {
  return (
    <ul className="flex flex-col">
      {links.map((l) => (
        <li key={`${l.href}-${l.label}`}>
          <NavLink href={l.href} className={ITEM}>
            {l.label}
          </NavLink>
        </li>
      ))}
    </ul>
  );
}

export function AccountMenu({ label, links, workspacesLabel, workspaces, signOut }: AccountMenuProps) {
  const { open, setOpen, button, panel } = useDisclosure();
  const panelId = useId();
  return (
    <div className="relative">
      <button
        ref={button}
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((v) => !v)}
        className="tap inline-flex items-center justify-center rounded-[var(--radius-inner)] hover:bg-brass-100/40"
      >
        <User aria-hidden className="size-5" />
        <span className="sr-only">{label}</span>
      </button>
      <div
        ref={panel}
        id={panelId}
        hidden={!open}
        className="surface-solid absolute right-0 top-full z-50 mt-2 w-64 p-2"
      >
        <MenuLinks links={links} />
        {workspaces.length ? (
          <>
            <p className="px-3 pt-2 text-xs uppercase tracking-wide text-muted">{workspacesLabel}</p>
            <MenuLinks links={workspaces} />
          </>
        ) : null}
        <SignOutButton csrfToken={signOut.csrfToken} label={signOut.label} className="w-full justify-start" />
      </div>
    </div>
  );
}
