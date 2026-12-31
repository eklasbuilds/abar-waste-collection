"use client";
import Link from "next/link";
import { DataTable, Filter, SearchBox, Sort, useList } from "@/components/dashboard/data-table";
import { PageHeader } from "@/components/dashboard/page-header";
import { REQUEST_DEFAULTS, STATUS_OPTIONS, requestColumns } from "@/components/dashboard/request-columns";
import type { CollectionRequest } from "@/lib/types";

const columns = requestColumns("customer");

export default function MyRequestsPage() {
  const list = useList<CollectionRequest>("/requests", REQUEST_DEFAULTS);
  return (
    <>
      <PageHeader title="My requests"><Link href="/dashboard/request-pickup" className="btn btn-primary">Request pickup</Link></PageHeader>
      <DataTable
        list={list}
        columns={columns}
        empty={{ title: "No requests yet", text: <Link href="/dashboard/request-pickup" className="btn btn-primary">Request your first pickup</Link> }}
        filters={
          <>
            <SearchBox list={list} label="Search by request number" />
            <Filter list={list} name="status" label="Filter by status" options={STATUS_OPTIONS} />
            <Sort list={list} options={[["createdAt:desc", "Newest first"], ["createdAt:asc", "Oldest first"]]} />
          </>
        }
      />
    </>
  );
}
