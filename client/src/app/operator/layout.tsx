import type { Metadata } from "next";
import { DashboardShell } from "@/components/dashboard/shell";
import { requireRole } from "@/lib/server";

export const metadata: Metadata = { title: "Dashboard", robots: { index: false } };

export default async function Layout({ children }: LayoutProps<"/operator">) {
  return <DashboardShell user={await requireRole("operator")}>{children}</DashboardShell>;
}
