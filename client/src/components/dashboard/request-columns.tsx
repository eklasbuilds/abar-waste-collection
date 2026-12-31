"use client";
import Link from "next/link";
import { PaymentBadge, REQUEST_LOOK, StatusBadge } from "@/components/ui/badges";
import { date, day, kg, money, sum } from "@/lib/format";
import { PAYMENT_STATUSES, REQUEST_STATUSES, type CollectionRequest, type Role } from "@/lib/types";
import type { Column } from "./data-table";

const BASE: Record<Role, string> = { customer: "/dashboard/requests", operator: "/operator/requests", admin: "/admin/requests" };

export function requestColumns(role: Role): Column<CollectionRequest>[] {
  const number: Column<CollectionRequest> = {
    header: "Request",
    primary: true,
    cell: (r) => (
      <>
        <Link href={`${BASE[role]}/${r._id}`} className="font-bold whitespace-nowrap text-primary underline-offset-4 hover:underline">{r.requestNumber}</Link>
        {role !== "customer" && <span className="block text-[0.9375rem] text-soft">{r.customer.name}</span>}
      </>
    ),
  };
  const waste: Column<CollectionRequest> = { header: "Waste", cell: (r) => r.items.map((i) => i.name).join(", ") };
  const weight: Column<CollectionRequest> = {
    header: role === "operator" ? "Estimated" : "Weight",
    align: "right",
    cell: (r) => <span className="whitespace-nowrap">{kg(sum(r.items.map((i) => (role === "operator" ? i.estimatedWeight : (i.actualWeight ?? i.estimatedWeight)))))}</span>,
  };
  const status: Column<CollectionRequest> = { header: "Status", cell: (r) => <StatusBadge status={r.status} /> };
  const view: Column<CollectionRequest> = { header: "Details", align: "right", cell: (r) => <Link href={`${BASE[role]}/${r._id}`} className="btn btn-outline btn-sm">View<span className="sr-only"> {r.requestNumber}</span></Link> };
  if (role === "operator") {
    return [
      number,
      { header: "Address", cell: (r) => `${r.pickup.address}, ${r.pickup.areaName}` },
      { header: "Preferred date", cell: (r) => day(r.pickup.preferredDate) },
      waste, weight, status, view,
    ];
  }
  return [
    number,
    { header: "Requested", cell: (r) => <span className="whitespace-nowrap">{date(r.createdAt)}</span> },
    ...(role === "admin" ? [{ header: "Area", cell: (r: CollectionRequest) => r.pickup.areaName }] : [waste]),
    weight,
    { header: "Fee", align: "right", cell: (r) => <span className="whitespace-nowrap">{money(r.finalFee ?? r.estimatedFee)}{r.finalFee === undefined && <span className="text-soft"> est.</span>}</span> },
    status,
    { header: "Payment", cell: (r) => <PaymentBadge status={r.paymentStatus} /> },
    view,
  ];
}

export const STATUS_OPTIONS = [["", "All statuses"], ...REQUEST_STATUSES.map((s) => [s, REQUEST_LOOK[s].label] as const)] as const;
export const PAYMENT_OPTIONS = [["", "All payments"], ...PAYMENT_STATUSES.map((s) => [s, s[0] + s.slice(1).toLowerCase()] as const)] as const;
export const REQUEST_SORTS = [
  ["createdAt:desc", "Newest first"],
  ["createdAt:asc", "Oldest first"],
  ["preferredDate:asc", "Pickup date, soonest"],
  ["preferredDate:desc", "Pickup date, latest"],
  ["finalFee:desc", "Highest final fee"],
] as const;
export const REQUEST_DEFAULTS = { sort: "createdAt", order: "desc" };
