"use client";
import { useQuery } from "@tanstack/react-query";
import { PackagePlus } from "lucide-react";
import Link from "next/link";
import { StatusBars } from "@/components/dashboard/charts";
import { PageHeader, Panel, StatGrid } from "@/components/dashboard/page-header";
import { StatusBadge } from "@/components/ui/badges";
import { EmptyState, ErrorState, PageSkeleton } from "@/components/ui/states";
import { api } from "@/lib/api";
import { date, kg, money } from "@/lib/format";
import type { CustomerStats } from "@/lib/types";

export default function CustomerOverview() {
  const { data, error, refetch } = useQuery({ queryKey: ["stats", "customer"], queryFn: () => api<CustomerStats>("/requests/stats") });
  if (error) return <ErrorState error={error} onRetry={() => refetch()} />;
  if (!data) return <PageSkeleton />;
  const due = data.statuses.find((s) => s.status === "AWAITING_PAYMENT")?.count ?? 0;
  return (
    <>
      <PageHeader title="Overview">
        <Link href="/dashboard/request-pickup" className="btn btn-primary"><PackagePlus className="size-5" aria-hidden /> Request pickup</Link>
      </PageHeader>
      {due > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-box bg-hivis px-5 py-4">
          <p className="text-lg font-semibold">{due === 1 ? "One pickup is" : `${due} pickups are`} waiting for payment.</p>
          <Link href="/dashboard/requests?status=AWAITING_PAYMENT" className="btn btn-neutral">Review and pay</Link>
        </div>
      )}
      <StatGrid
        stats={[
          { label: "Total requests", value: data.totalRequests, href: "/dashboard/requests" },
          { label: "Pending requests", value: data.pendingRequests, href: "/dashboard/requests?status=REQUESTED" },
          { label: "Scheduled pickups", value: data.scheduledPickups, href: "/dashboard/requests?status=SCHEDULED" },
          { label: "Completed collections", value: data.completedCollections, href: "/dashboard/requests?status=COMPLETED" },
          { label: "Total waste collected", value: kg(data.totalWaste) },
          { label: "Total amount paid", value: money(data.totalPaid), href: "/dashboard/payments" },
        ]}
      />
      <div className="grid items-start gap-6 xl:grid-cols-[1.6fr_1fr]">
        <Panel title="Recent requests" action={data.recent.length > 0 && <Link href="/dashboard/requests" className="font-semibold text-primary underline-offset-4 hover:underline">See all</Link>}>
          {data.recent.length === 0 ? (
            <EmptyState title="No requests yet">
              <p>Tell us what you have and when to come. It takes about two minutes.</p>
              <Link href="/dashboard/request-pickup" className="btn btn-primary">Request your first pickup</Link>
            </EmptyState>
          ) : (
            <ul className="divide-y divide-base-300">
              {data.recent.map((r) => (
                <li key={r._id}>
                  <Link href={`/dashboard/requests/${r._id}`} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 py-3.5 hover:text-primary">
                    <span className="min-w-0">
                      <span className="block font-bold">{r.requestNumber}</span>
                      <span className="block text-[0.9375rem] text-soft">{r.items.map((i) => i.name).join(", ")} · {date(r.createdAt)}</span>
                    </span>
                    <StatusBadge status={r.status} />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Panel>
        <Panel title="Requests by status"><StatusBars statuses={data.statuses} /></Panel>
      </div>
    </>
  );
}
