"use client";
import { zodResolver } from "@hookform/resolvers/zod";
import { useQuery } from "@tanstack/react-query";
import { CircleCheck } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { useForm } from "react-hook-form";
import type { z } from "zod";
import { PageHeader } from "@/components/dashboard/page-header";
import { useRequestAction } from "@/components/dashboard/use-request";
import { SelectField, SubmitButton, TextArea, TextField } from "@/components/ui/form";
import { EmptyState, ErrorState, PageSkeleton } from "@/components/ui/states";
import { api, ApiError } from "@/lib/api";
import { date, kg, sum } from "@/lib/format";
import { recyclingSchema } from "@/lib/schemas";
import type { Center, CollectionRequest, Page, RequestItem } from "@/lib/types";

export default function RecyclingPage() {
  const focus = useSearchParams().get("request");
  const requests = useQuery({ queryKey: ["recycling"], queryFn: () => api<Page<CollectionRequest>>("/operator/requests?status=PAID&limit=50&order=asc") });
  const centers = useQuery({ queryKey: ["centers", "active"], queryFn: () => api<Center[]>("/operator/recycling-centers") });
  const error = requests.error ?? centers.error;
  if (error) return <ErrorState error={error} onRetry={() => { void requests.refetch(); void centers.refetch(); }} />;
  if (!requests.data || !centers.data) return <PageSkeleton />;
  const sorted = [...requests.data.items].sort((a, b) => Number(b._id === focus) - Number(a._id === focus));
  return (
    <>
      <PageHeader title="Sorting and recycling" text="Paid requests that still need their waste recorded." />
      {sorted.length === 0 ? (
        <div className="panel"><EmptyState title="Nothing to sort right now"><p>Requests appear here as soon as the customer has paid.</p><Link href="/operator/requests" className="btn btn-outline">Assigned requests</Link></EmptyState></div>
      ) : (
        sorted.map((r) => <RequestCard key={r._id} request={r} centers={centers.data} />)
      )}
    </>
  );
}

function RequestCard({ request, centers }: { request: CollectionRequest; centers: Center[] }) {
  const complete = useRequestAction("operator", request._id);
  const done = request.items.filter((i) => i.recycling.status === "PROCESSED").length;
  const ready = done === request.items.length;
  return (
    <section className="panel overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-base-300 bg-base-200 px-5 py-4 sm:px-6">
        <div>
          <h2 className="text-xl"><Link href={`/operator/requests/${request._id}`} className="underline-offset-4 hover:underline">{request.requestNumber}</Link></h2>
          <p className="text-soft">{request.customer.name}{request.pickupRecord && `, collected ${date(request.pickupRecord.collectedAt)}`} · {done} of {request.items.length} processed</p>
        </div>
        <button type="button" className="btn btn-primary" disabled={!ready || complete.isPending} onClick={() => complete.mutate({ path: "/complete", success: `${request.requestNumber} is complete.` })}>
          {complete.isPending && <span className="loading loading-spinner loading-sm" aria-hidden />} Mark as completed
        </button>
      </div>
      <ul className="divide-y divide-base-300">
        {request.items.map((item) => <li key={item._id} className="p-5 sm:p-6"><ItemForm request={request} item={item} centers={centers} /></li>)}
      </ul>
    </section>
  );
}

function ItemForm({ request, item, centers }: { request: CollectionRequest; item: RequestItem; centers: Center[] }) {
  const { recycling, actualWeight = 0 } = item;
  const processed = recycling.status === "PROCESSED";
  const [editing, setEditing] = useState(!processed);
  const action = useRequestAction("operator", request._id);
  const { register, handleSubmit, setValue, setError, formState: { errors } } = useForm<z.infer<typeof recyclingSchema>>({
    resolver: zodResolver(recyclingSchema),
    defaultValues: {
      recyclableWeight: recycling.recyclableWeight,
      nonRecyclableWeight: recycling.nonRecyclableWeight,
      centerId: recycling.centerId ?? "",
      notes: recycling.notes ?? "",
    },
  });
  const heading = (
    <div>
      <h3 className="text-lg">{item.name}</h3>
      <p className="text-soft">Collected {kg(actualWeight)}</p>
    </div>
  );
  if (!editing) {
    return (
      <div className="flex flex-wrap items-center justify-between gap-4">
        {heading}
        <p className="flex items-center gap-2"><CircleCheck className="size-5 text-primary" aria-hidden /> {kg(recycling.recyclableWeight ?? 0)} recyclable, {kg(recycling.nonRecyclableWeight ?? 0)} not{recycling.centerName && `. Sent to ${recycling.centerName}`}</p>
        <button type="button" className="btn btn-outline btn-sm" onClick={() => setEditing(true)}>Edit</button>
      </div>
    );
  }
  const submit = handleSubmit((v) => {
    if (Math.round((v.recyclableWeight + v.nonRecyclableWeight) * 100) !== Math.round(actualWeight * 100)) {
      return setError("nonRecyclableWeight", { message: `The two weights must add up to ${kg(actualWeight)}. They come to ${kg(sum([v.recyclableWeight, v.nonRecyclableWeight]))}.` });
    }
    action.mutate(
      { path: `/recycling/${item._id}`, method: "PUT", body: { ...v, centerId: v.centerId || null, notes: v.notes || undefined }, success: `${item.name} recorded.` },
      {
        onSuccess: () => setEditing(false),
        onError: (e) => {
          if (e instanceof ApiError) for (const [field, message] of Object.entries(e.errors ?? {})) setError(field as "notes", { message });
        },
      },
    );
  });
  return (
    <form noValidate onSubmit={submit} className="grid gap-5 lg:grid-cols-[10rem_1fr]">
      {heading}
      <div className="grid gap-5 sm:grid-cols-2">
        <TextField
          label="Recyclable (kg)"
          type="number"
          inputMode="decimal"
          min="0"
          max={actualWeight}
          step="any"
          error={errors.recyclableWeight?.message}
          {...register("recyclableWeight", {
            valueAsNumber: true,
            // Fill in the remainder, which the operator can still correct
            onChange: (e) => {
              const value = Number(e.target.value);
              if (e.target.value && value >= 0 && value <= actualWeight) setValue("nonRecyclableWeight", sum([actualWeight, -value]), { shouldValidate: true });
            },
          })}
        />
        <TextField label="Not recyclable (kg)" type="number" inputMode="decimal" min="0" max={actualWeight} step="any" error={errors.nonRecyclableWeight?.message} {...register("nonRecyclableWeight", { valueAsNumber: true })} />
        <SelectField label="Recycling center" optional error={errors.centerId?.message} {...register("centerId")}>
          <option value="">None</option>
          {centers.map((c) => <option key={c._id} value={c._id}>{c.name}</option>)}
        </SelectField>
        <TextArea label="Processing notes" optional rows={1} error={errors.notes?.message} {...register("notes")} />
        <div className="flex gap-3 sm:col-span-2">
          <SubmitButton busy={action.isPending} className="btn-primary btn-sm">Save as processed</SubmitButton>
          {processed && <button type="button" className="btn btn-ghost btn-sm" onClick={() => setEditing(false)}>Keep as it was</button>}
        </div>
      </div>
    </form>
  );
}
