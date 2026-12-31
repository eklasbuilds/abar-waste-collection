"use client";
import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { MonthlyChart, RankedBars, StatusBars } from "@/components/dashboard/charts";
import { PageHeader, Panel, StatGrid } from "@/components/dashboard/page-header";
import { ErrorState, PageSkeleton } from "@/components/ui/states";
import { api } from "@/lib/api";
import { kg } from "@/lib/format";
import type { OperatorStats } from "@/lib/types";

export default function OperatorOverview() {
  const { data, error, refetch } = useQuery({ queryKey: ["stats", "operator"], queryFn: () => api<OperatorStats>("/operator/stats") });
  if (error) return <ErrorState error={error} onRetry={() => refetch()} />;
  if (!data) return <PageSkeleton />;
  return (
    <>
      <PageHeader title="Overview" />
      {data.awaitingRecycling > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-box bg-hivis px-5 py-4">
          <p className="text-lg font-semibold">{data.awaitingRecycling === 1 ? "One paid request is" : `${data.awaitingRecycling} paid requests are`} ready for sorting.</p>
          <Link href="/operator/recycling" className="btn btn-neutral">Record recycling</Link>
        </div>
      )}
      <StatGrid
        stats={[
          { label: "Total assigned requests", value: data.totalAssigned, href: "/operator/requests" },
          { label: "New assigned requests", value: data.newAssigned, href: "/operator/requests?status=APPROVED" },
          { label: "Scheduled pickups", value: data.scheduledPickups, href: "/operator/requests?status=SCHEDULED" },
          { label: "Collected, not finished", value: data.collected },
          { label: "Completed requests", value: data.completed, href: "/operator/requests?status=COMPLETED" },
          { label: "Total collected weight", value: kg(data.totalWaste) },
        ]}
      />
      <div className="grid gap-6 xl:grid-cols-2">
        <Panel title="Waste collected each month"><MonthlyChart data={data.monthly} dataKey="weight" label="Collected weight" format={kg} /></Panel>
        <Panel title="Collections each month"><MonthlyChart data={data.monthly} dataKey="count" label="Collections" format={(n) => `${n} collection${n === 1 ? "" : "s"}`} /></Panel>
        <Panel title="Waste by category"><RankedBars empty="Nothing collected yet." rows={data.byCategory.map((c) => ({ label: c.name, value: c.weight, text: kg(c.weight) }))} /></Panel>
        <Panel title="Requests by status"><StatusBars statuses={data.statuses} /></Panel>
      </div>
    </>
  );
}
