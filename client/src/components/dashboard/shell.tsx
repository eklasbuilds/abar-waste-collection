"use client";
import { ClipboardList, CreditCard, Factory, House, KeyRound, LayoutDashboard, MapPinned, Menu, PackagePlus, Recycle, Shapes, UserRound, UsersRound, X, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { Logo } from "@/components/ui/logo";
import { UserMenu } from "@/components/user-menu";
import { homeFor, profileFor } from "@/lib/roles";
import type { Role, SessionUser } from "@/lib/types";
import { Notifications } from "./notifications";

const NAV: Record<Role, [string, string, LucideIcon][]> = {
  customer: [
    ["/dashboard", "Overview", LayoutDashboard],
    ["/dashboard/request-pickup", "Request pickup", PackagePlus],
    ["/dashboard/requests", "My requests", ClipboardList],
    ["/dashboard/payments", "Payment history", CreditCard],
    ["/dashboard/profile", "Profile", UserRound],
  ],
  operator: [
    ["/operator/dashboard", "Overview", LayoutDashboard],
    ["/operator/requests", "Assigned requests", ClipboardList],
    ["/operator/recycling", "Sorting and recycling", Recycle],
    ["/operator/profile", "Profile", UserRound],
  ],
  admin: [
    ["/admin/dashboard", "Overview", LayoutDashboard],
    ["/admin/requests", "Collection requests", ClipboardList],
    ["/admin/categories", "Waste categories", Shapes],
    ["/admin/operators", "Operators", UsersRound],
    ["/admin/areas", "Collection areas", MapPinned],
    ["/admin/recycling-centers", "Recycling centers", Factory],
    ["/admin/profile", "Profile", UserRound],
  ],
};
const TITLE: Record<Role, string> = { customer: "Customer", operator: "Operator", admin: "Admin" };

export function DashboardShell({ user, children }: { user: SessionUser; children: ReactNode }) {
  const path = usePathname();
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    const close = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("keydown", close);
    return () => document.removeEventListener("keydown", close);
  }, [open]);

  const isCurrent = (href: string) => path === href || (href !== "/dashboard" && path.startsWith(`${href}/`));
  const item = "flex items-center gap-3 rounded-lg px-3 py-2.5 font-semibold";

  return (
    <div className="flex min-h-dvh grow bg-base-200">
      {open && <button type="button" aria-label="Close menu" className="fixed inset-0 z-40 bg-ink/50 lg:hidden" onClick={() => setOpen(false)} />}
      <aside
        className={`fixed inset-y-0 left-0 z-50 flex w-68 shrink-0 flex-col overflow-y-auto bg-pine p-4 text-white transition-transform lg:sticky lg:top-0 lg:z-auto lg:h-dvh lg:translate-x-0 ${open ? "translate-x-0" : "invisible -translate-x-full lg:visible"}`}
      >
        <div className="flex items-center justify-between px-2 pt-1 pb-6">
          <Link href="/" aria-label="Abar home"><Logo inverted /></Link>
          <button type="button" className="btn btn-square border-0 bg-white/10 text-white btn-sm lg:hidden" onClick={() => setOpen(false)} aria-label="Close menu"><X className="size-5" /></button>
        </div>
        <nav aria-label="Dashboard" className="flex flex-col gap-1">
          {NAV[user.role].map(([href, label, Icon]) => (
            <Link key={href} href={href} onClick={() => setOpen(false)} aria-current={isCurrent(href) ? "page" : undefined} className={`${item} ${isCurrent(href) ? "bg-hivis text-ink" : "text-white/85 hover:bg-white/10 hover:text-white"}`}>
              <Icon className="size-5 shrink-0" aria-hidden /> {label}
            </Link>
          ))}
        </nav>
        <Link href="/" className={`${item} mt-auto text-white/85 hover:bg-white/10 hover:text-white`}><House className="size-5" aria-hidden /> Back to website</Link>
      </aside>

      <div className="flex min-w-0 grow flex-col">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-3 border-b border-base-300 bg-base-100 px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-2">
            <button type="button" className="btn btn-square btn-ghost lg:hidden" onClick={() => setOpen(true)} aria-label="Open menu" aria-expanded={open}><Menu className="size-6" /></button>
            <Link href={homeFor(user.role)} className="font-bold">{TITLE[user.role]} dashboard</Link>
          </div>
          <div className="flex items-center gap-1">
            <Notifications />
            <UserMenu user={user} />
          </div>
        </header>
        <main className="flex w-full min-w-0 grow flex-col gap-6 p-4 sm:p-6 lg:p-8">
          {user.mustChangePassword && !path.endsWith("/profile") && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-box bg-hivis px-5 py-3.5" role="status">
              <p className="flex items-center gap-3 font-semibold"><KeyRound className="size-5 shrink-0" aria-hidden /> You are using a temporary password. Please choose your own.</p>
              <Link href={`${profileFor(user.role)}#password`} className="btn btn-neutral btn-sm">Change password</Link>
            </div>
          )}
          {children}
        </main>
      </div>
    </div>
  );
}
