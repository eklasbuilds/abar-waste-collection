"use client";
import { useQuery } from "@tanstack/react-query";
import { DataTable, Filter, SearchBox, Sort, useList } from "@/components/dashboard/data-table";
import { PageHeader } from "@/components/dashboard/page-header";
import { PAYMENT_OPTIONS, REQUEST_DEFAULTS, REQUEST_SORTS, STATUS_OPTIONS, requestColumns } from "@/components/dashboard/request-columns";
import { api } from "@/lib/api";
import type { Area, CollectionRequest, Page } from "@/lib/types";

const columns = requestColumns("admin");

export default function AdminRequestsPage() {
  const list = useList<CollectionRequest>("/admin/requests", REQUEST_DEFAULTS);
  const areas = useQuery({ queryKey: ["areas", "options"], queryFn: () => api<Page<Area>>("/admin/areas?limit=50&sort=name&order=asc") });
  return (
    <>
      <PageHeader title="Collection requests" />
      <DataTable
        list={list}
        columns={columns}
        empty={{ title: "No requests yet", text: "Requests appear here as soon as customers submit them." }}
        filters={
          <>
            <SearchBox list={list} label="Search number, customer or address" />
            <Filter list={list} name="status" label="Filter by request status" options={STATUS_OPTIONS} />
            <Filter list={list} name="paymentStatus" label="Filter by payment status" options={PAYMENT_OPTIONS} />
            <Filter list={list} name="areaId" label="Filter by area" options={[["", "All areas"], ...(areas.data?.items.map((a) => [a._id, a.name] as const) ?? [])]} />
            <Sort list={list} options={REQUEST_SORTS} />
          </>
        }
      />
    </>
  );
}
