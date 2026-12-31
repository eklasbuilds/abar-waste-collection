"use client";
import Link from "next/link";
import { useState } from "react";
import { DataTable, Filter, useList, type Column } from "@/components/dashboard/data-table";
import { Facts, PageHeader } from "@/components/dashboard/page-header";
import { PaymentBadge } from "@/components/ui/badges";
import { Dialog } from "@/components/ui/dialog";
import { dateTime, money, payMethod } from "@/lib/format";
import type { Payment } from "@/lib/types";

export default function PaymentHistoryPage() {
  const list = useList<Payment>("/payments");
  const [selected, setSelected] = useState<Payment>();
  const columns: Column<Payment>[] = [
    { header: "Request", primary: true, cell: (p) => <Link href={`/dashboard/requests/${p.requestId}`} className="font-bold whitespace-nowrap text-primary underline-offset-4 hover:underline">{p.requestNumber}</Link> },
    { header: "Transaction ID", cell: (p) => <span className="text-[0.9375rem] break-all">{p.tranId}</span> },
    { header: "Amount", align: "right", cell: (p) => <span className="font-bold">{money(p.amount)}</span> },
    { header: "Method", cell: (p) => payMethod(p.method) ?? "Not chosen" },
    { header: "Date", cell: (p) => <span className="whitespace-nowrap">{dateTime(p.paidAt ?? p.createdAt)}</span> },
    { header: "Status", cell: (p) => <PaymentBadge status={p.status} /> },
    { header: "Details", align: "right", cell: (p) => <button type="button" className="btn btn-outline btn-sm" onClick={() => setSelected(p)}>View details</button> },
  ];
  return (
    <>
      <PageHeader title="Payment history" />
      <DataTable
        list={list}
        columns={columns}
        empty={{ title: "No payments yet", text: "Payments appear here once a pickup has been weighed and you have paid for it." }}
        filters={<Filter list={list} name="status" label="Filter by status" options={[["", "All payments"], ["PAID", "Paid"], ["PENDING", "Pending"], ["FAILED", "Failed"]]} />}
      />
      <Dialog open={Boolean(selected)} onClose={() => setSelected(undefined)} title="Payment details">
        {selected && (
          <>
            <div className="mb-6 flex items-center justify-between gap-4">
              <p className="text-4xl font-bold tracking-tight">{money(selected.amount)}</p>
              <PaymentBadge status={selected.status} />
            </div>
            <Facts
              items={[
                ["Request", selected.requestNumber],
                ["Transaction ID", selected.tranId],
                ["Method", payMethod(selected.method)],
                ["Bank transaction ID", selected.bankTranId],
                ["Gateway", selected.gateway],
                ["Started", dateTime(selected.createdAt)],
                ["Paid", selected.paidAt && dateTime(selected.paidAt)],
                ["What went wrong", selected.failureReason],
              ]}
            />
            <Link href={`/dashboard/requests/${selected.requestId}`} className="btn mt-7 btn-primary">Open request</Link>
          </>
        )}
      </Dialog>
    </>
  );
}
