"use client";
import { LayoutDashboard, Menu, X } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { Logo } from "@/components/ui/logo";
import { UserMenu } from "@/components/user-menu";
import { homeFor } from "@/lib/roles";
import type { SessionUser } from "@/lib/types";

const LINKS = [
  ["/", "Home"],
  ["/about", "About us"],
  ["/services", "Services"],
  ["/waste-categories", "Categories"],
] as const;

export function Navbar({ user }: { user: SessionUser | null }) {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const links = LINKS.map(([href, label]) => (
    <Link
      key={href}
      href={href}
      onClick={() => setOpen(false)}
      aria-current={path === href ? "page" : undefined}
      className="rounded-md px-3 py-2 font-semibold hover:bg-base-200 aria-[current=page]:text-primary aria-[current=page]:underline aria-[current=page]:decoration-[3px] aria-[current=page]:underline-offset-8"
    >
      {label}
    </Link>
  ));
  const account = user ? (
    <Link href={homeFor(user.role)} className="btn btn-primary" onClick={() => setOpen(false)}>
      <LayoutDashboard className="size-4.5" aria-hidden /> Dashboard
    </Link>
  ) : (
    <>
      <Link href="/login" className="btn btn-ghost" onClick={() => setOpen(false)}>
        Log in
      </Link>
      <Link href="/register" className="btn btn-primary" onClick={() => setOpen(false)}>
        Register
      </Link>
    </>
  );

  return (
    <header className="sticky top-0 z-40 border-b border-base-300 bg-base-100">
      <div className="wrap flex h-18 items-center justify-between gap-4">
        <Link href="/" aria-label="Abar home">
          <Logo />
        </Link>
        <nav aria-label="Main" className="hidden items-center gap-1 lg:flex">
          {links}
        </nav>
        <div className="flex items-center gap-2">
          <div className="hidden items-center gap-2 lg:flex">{account}</div>
          {user && <UserMenu user={user} />}
          <button type="button" className="btn btn-square btn-ghost lg:hidden" aria-expanded={open} aria-controls="mobile-menu" aria-label="Menu" onClick={() => setOpen(!open)}>
            {open ? <X className="size-6" /> : <Menu className="size-6" />}
          </button>
        </div>
      </div>
      {open && (
        <nav id="mobile-menu" aria-label="Main" className="border-t border-base-300 lg:hidden">
          <div className="wrap flex flex-col gap-1 py-4">
            {links}
            <div className="mt-3 grid grid-flow-col gap-2">{account}</div>
          </div>
        </nav>
      )}
    </header>
  );
}
