"use client";
import { zodResolver } from "@hookform/resolvers/zod";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useState } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import type { z } from "zod";
import { Panel } from "@/components/dashboard/page-header";
import { RequestView } from "@/components/dashboard/request-view";
import { useRequest, useRequestAction } from "@/components/dashboard/use-request";
import { ImageUpload, SelectField, SubmitButton, TextArea, TextField } from "@/components/ui/form";
import { ErrorState, PageSkeleton } from "@/components/ui/states";
import { day, daysFromNow, money, slot, sum, today } from "@/lib/format";
import { collectSchema, scheduleSchema } from "@/lib/schemas";
import { TIME_SLOTS, type CollectionRequest } from "@/lib/types";

type Action = ReturnType<typeof useRequestAction>;

export default function OperatorRequestPage() {
  const { id } = useParams<{ id: string }>();
  const { data: request, error, refetch } = useRequest("operator", id);
  const action = useRequestAction("operator", id);
  if (error) return <ErrorState error={error} onRetry={() => refetch()} />;
  if (!request) return <PageSkeleton />;
  return <RequestView request={request} role="operator" back={{ href: "/operator/requests", label: "Assigned requests" }} actions={<NextStep request={request} action={action} />} />;
}

function NextStep({ request, action }: { request: CollectionRequest; action: Action }) {
  const [rescheduling, setRescheduling] = useState(false);
  if (request.status === "APPROVED" || (request.status === "SCHEDULED" && rescheduling)) {
    return <ScheduleForm request={request} action={action} onDone={() => setRescheduling(false)} onCancel={rescheduling ? () => setRescheduling(false) : undefined} />;
  }
  if (request.status === "SCHEDULED") return <CollectForm request={request} action={action} onReschedule={() => setRescheduling(true)} />;
  if (request.status === "COLLECTED") {
    return (
      <div className="flex flex-wrap items-center justify-between gap-5 rounded-box bg-hivis p-6">
        <div>
          <p className="font-semibold">Final fee, calculated from the recorded weights</p>
          <p className="text-4xl font-bold tracking-tight [font-stretch:112%]">{money(request.finalFee ?? 0)}</p>
          <p className="mt-1">Confirm it to send the bill to {request.customer.name}.</p>
        </div>
        <button type="button" className="btn btn-neutral btn-lg" disabled={action.isPending} onClick={() => action.mutate({ path: "/confirm-fee", success: "Fee confirmed. The customer has been notified." })}>
          {action.isPending && <span className="loading loading-spinner loading-sm" aria-hidden />} Confirm final fee
        </button>
      </div>
    );
  }
  if (request.status === "AWAITING_PAYMENT") return <p className="panel px-5 py-4">Waiting for {request.customer.name} to pay. You can record recycling after that.</p>;
  if (request.status === "PAID") {
    return (
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-box bg-hivis px-6 py-5">
        <p className="text-lg font-semibold">Paid. Now record how the waste was sorted.</p>
        <Link href={`/operator/recycling?request=${request._id}`} className="btn btn-neutral">Record recycling</Link>
      </div>
    );
  }
  return null;
}

function ScheduleForm({ request, action, onDone, onCancel }: { request: CollectionRequest; action: Action; onDone: () => void; onCancel?: () => void }) {
  const { preferredDate, timeSlot } = request.pickup;
  const { register, handleSubmit, formState: { errors } } = useForm<z.infer<typeof scheduleSchema>>({
    resolver: zodResolver(scheduleSchema),
    defaultValues: {
      date: request.schedule?.date ?? (preferredDate >= today() ? preferredDate : ""),
      timeSlot: (request.schedule?.timeSlot ?? timeSlot) as (typeof TIME_SLOTS)[number],
    },
  });
  return (
    <Panel title={onCancel ? "Change the pickup time" : "Confirm a pickup time"}>
      <p className="-mt-2 mb-5 text-soft">The customer asked for {day(preferredDate)}, {slot(timeSlot)}.</p>
      <form noValidate className="grid gap-5 sm:grid-cols-2" onSubmit={handleSubmit((v) => action.mutate({ path: "/schedule", body: v, success: "Pickup time saved. The customer has been notified." }, { onSuccess: onDone }))}>
        <TextField label="Pickup date" type="date" min={today()} max={daysFromNow(90)} error={errors.date?.message} {...register("date")} />
        <SelectField label="Time slot" error={errors.timeSlot?.message} {...register("timeSlot")}>
          {TIME_SLOTS.map((s) => <option key={s} value={s}>{slot(s)}</option>)}
        </SelectField>
        <div className="flex flex-wrap gap-3 sm:col-span-2">
          <SubmitButton busy={action.isPending}>Save schedule</SubmitButton>
          {onCancel && <button type="button" className="btn btn-ghost" onClick={onCancel}>Keep current time</button>}
        </div>
      </form>
    </Panel>
  );
}

function CollectForm({ request, action, onReschedule }: { request: CollectionRequest; action: Action; onReschedule: () => void }) {
  const [uploading, setUploading] = useState(false);
  const { register, control, handleSubmit, formState: { errors } } = useForm<z.infer<typeof collectSchema>>({
    resolver: zodResolver(collectSchema),
    defaultValues: { weights: request.items.map(() => ({ value: undefined as unknown as number })), collectedDate: today(), notes: "", proofImage: "" },
  });
  const weights = useWatch({ control, name: "weights" });
  const preview = sum(request.items.map((item, i) => (weights[i]?.value || 0) * item.unitPrice));
  return (
    <Panel title="Record the collection" action={<button type="button" className="btn btn-outline btn-sm" onClick={onReschedule}>Change pickup time</button>}>
      <form
        noValidate
        className="flex flex-col gap-6"
        onSubmit={handleSubmit((v) =>
          action.mutate({
            path: "/collect",
            body: { items: request.items.map((item, i) => ({ itemId: item._id, actualWeight: v.weights[i].value })), collectedDate: v.collectedDate, notes: v.notes || undefined, proofImage: v.proofImage || undefined },
            success: "Collection recorded.",
          }),
        )}
      >
        <div className="grid gap-5 sm:grid-cols-2">
          {request.items.map((item, i) => (
            <TextField key={item._id} label={`${item.name}: actual weight (kg)`} type="number" inputMode="decimal" min="0.1" step="any" hint={`Estimated ${item.estimatedWeight} kg, ${money(item.unitPrice)} per kg`} error={errors.weights?.[i]?.value?.message} {...register(`weights.${i}.value`, { valueAsNumber: true })} />
          ))}
        </div>
        <div className="grid gap-5 border-t border-base-300 pt-6 sm:grid-cols-2">
          <TextField label="Collection date" type="date" max={today()} error={errors.collectedDate?.message} {...register("collectedDate")} />
          <Controller control={control} name="proofImage" render={({ field }) => <ImageUpload kind="proofs" label="Proof photo" optional value={field.value} onChange={field.onChange} onBusyChange={setUploading} />} />
          <TextArea className="sm:col-span-2" label="Collection notes" optional error={errors.notes?.message} {...register("notes")} />
        </div>
        <div className="flex flex-wrap items-center justify-between gap-4 border-t border-base-300 pt-5">
          <p>Fee at these weights: <strong className="text-xl tabular-nums">{money(preview)}</strong></p>
          <SubmitButton busy={action.isPending} disabled={uploading}>Save collection</SubmitButton>
        </div>
      </form>
    </Panel>
  );
}
