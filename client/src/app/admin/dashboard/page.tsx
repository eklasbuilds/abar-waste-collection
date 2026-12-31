"use client";
import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { MonthlyChart, RankedBars, RecyclingSplit, StatusBars } from "@/components/dashboard/charts";
import { PageHeader, Panel, StatGrid } from "@/components/dashboard/page-header";
import { ErrorState, PageSkeleton } from "@/components/ui/states";
import { api } from "@/lib/api";
import { kg, money } from "@/lib/format";
import type { AdminStats } from "@/lib/types";

export default function AdminOverview() {
  const { data, error, refetch } = useQuery({ queryKey: ["stats", "admin"], queryFn: () => api<AdminStats>("/admin/stats") });
  if (error) return <ErrorState error={error} onRetry={() => refetch()} />;
  if (!data) return <PageSkeleton />;
  return (
    <>
      <PageHeader title="Overview" />
      {data.pendingRequests > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-box bg-hivis px-5 py-4">
          <p className="text-lg font-semibold">{data.pendingRequests === 1 ? "One request is" : `${data.pendingRequests} requests are`} waiting for approval.</p>
          <Link href="/admin/requests?status=REQUESTED" className="btn btn-neutral">Review requests</Link>
        </div>
      )}
      <StatGrid
        stats={[
          { label: "Total customers", value: data.totalCustomers },
          { label: "Total operators", value: data.totalOperators, href: "/admin/operators" },
          { label: "Total collection requests", value: data.totalRequests, href: "/admin/requests" },
          { label: "Pending requests", value: data.pendingRequests, href: "/admin/requests?status=REQUESTED" },
          { label: "Scheduled pickups", value: data.scheduledPickups, href: "/admin/requests?status=SCHEDULED" },
          { label: "Completed requests", value: data.completedRequests, href: "/admin/requests?status=COMPLETED" },
          { label: "Total waste collected", value: kg(data.totalWaste) },
          { label: "Total recycled waste", value: kg(data.totalRecycled) },
          { label: "Total revenue", value: money(data.totalRevenue) },
        ]}
      />
      <div className="grid gap-6 xl:grid-cols-2">
        <Panel title="Requests each month"><MonthlyChart data={data.monthlyRequests} dataKey="count" label="Requests" format={(n) => `${n} request${n === 1 ? "" : "s"}`} /></Panel>
        <Panel title="Revenue each month"><MonthlyChart data={data.monthlyRevenue} dataKey="revenue" label="Revenue" format={money} /></Panel>
        <Panel title="Waste collected each month"><MonthlyChart data={data.monthlyWaste} dataKey="weight" label="Collected weight" format={kg} /></Panel>
        <Panel title="Recycled and not recycled"><RecyclingSplit recycled={data.totalRecycled} rest={data.totalNonRecyclable} /></Panel>
        <Panel title="Waste by category"><RankedBars empty="Nothing collected yet." rows={data.byCategory.map((c) => ({ label: c.name, value: c.weight, text: kg(c.weight) }))} /></Panel>
        <Panel title="Requests by status"><StatusBars statuses={data.statuses} /></Panel>
        <Panel title="Collection by area"><RankedBars empty="Nothing collected yet." rows={data.byArea.map((a) => ({ label: a.area, note: `${a.requests} request${a.requests === 1 ? "" : "s"}, ${money(a.revenue)}`, value: a.weight, text: kg(a.weight) }))} /></Panel>
        <Panel title="Recycling center performance">
          <RankedBars empty="No waste has been sent to a center yet." rows={data.byCenter.map((c) => ({ label: c.name, note: `${c.recoveryRate}% recovered`, value: c.received, text: kg(c.received) }))} />
        </Panel>
      </div>
    </>
  );
}
