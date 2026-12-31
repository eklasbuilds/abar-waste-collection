"use client";
import { DataTable, Filter, SearchBox, Sort, useList } from "@/components/dashboard/data-table";
import { PageHeader } from "@/components/dashboard/page-header";
import { REQUEST_DEFAULTS, REQUEST_SORTS, STATUS_OPTIONS, requestColumns } from "@/components/dashboard/request-columns";
import type { CollectionRequest } from "@/lib/types";

const columns = requestColumns("operator");
const options = STATUS_OPTIONS.filter(([value]) => value !== "REQUESTED"); // never assigned at that point

export default function AssignedRequestsPage() {
  const list = useList<CollectionRequest>("/operator/requests", REQUEST_DEFAULTS);
  return (
    <>
      <PageHeader title="Assigned requests" />
      <DataTable
        list={list}
        columns={columns}
        empty={{ title: "Nothing assigned yet", text: "New pickups appear here when an admin assigns them to you." }}
        filters={
          <>
            <SearchBox list={list} label="Search number, customer or address" />
            <Filter list={list} name="status" label="Filter by status" options={options} />
            <Sort list={list} options={REQUEST_SORTS} />
          </>
        }
      />
    </>
  );
}
