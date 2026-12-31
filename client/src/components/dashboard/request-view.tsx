"use client";
import { Check } from "lucide-react";
import Image from "next/image";
import type { ReactNode } from "react";
import { skipOptimizer } from "@/components/site/category-card";
import { PaymentBadge, REQUEST_LOOK, StatusBadge } from "@/components/ui/badges";
import { date, dateTime, day, kg, money, slot, sum } from "@/lib/format";
import type { CollectionRequest, RequestStatus, Role } from "@/lib/types";
import { Facts, PageHeader, Panel } from "./page-header";

const FLOW: RequestStatus[] = ["REQUESTED", "APPROVED", "SCHEDULED", "COLLECTED", "AWAITING_PAYMENT", "PAID", "COMPLETED"];

export function Timeline({ request }: { request: CollectionRequest }) {
  const history = request.statusHistory ?? [];
  const ended = request.status === "REJECTED" || request.status === "CANCELLED";
  // A reassignment sends a request back to approved, so show the newest time each step was reached
  const latest = (s: RequestStatus) => history.findLast((h) => h.status === s);
  const position = FLOW.indexOf(request.status);
  const steps = ended ? [...FLOW.filter((s) => latest(s)), request.status] : FLOW;
  return (
    <ol className="flex flex-col">
      {steps.map((s, i) => {
        const done = ended || i <= position;
        const entry = done ? latest(s) : undefined;
        const bad = s === "REJECTED" || s === "CANCELLED";
        return (
          <li key={s} className="relative flex gap-4 pb-5 last:pb-0" aria-current={s === request.status ? "step" : undefined}>
            {i < steps.length - 1 && <span className={`absolute top-6 bottom-0 left-[0.6875rem] w-0.5 ${ended || i < position ? "bg-primary" : "bg-base-300"}`} aria-hidden />}
            <span className={`z-10 grid size-6 shrink-0 place-items-center rounded-full ${bad ? "bg-error text-white" : done ? "bg-primary text-white" : "border-2 border-base-300 bg-base-100"}`}>{done && !bad && <Check className="size-4" aria-hidden />}</span>
            <div className="min-w-0">
              <p className={`leading-6 ${done ? "font-bold" : "text-soft"}`}>{REQUEST_LOOK[s].label}</p>
              {entry && <p className="text-[0.9375rem] text-soft">{dateTime(entry.at)}</p>}
              {entry?.note && <p className="text-[0.9375rem] wrap-anywhere">{entry.note}</p>}
            </div>
          </li>
        );
      })}
    </ol>
  );
}

function Items({ request }: { request: CollectionRequest }) {
  const weighed = request.items.every((i) => i.actualWeight !== undefined);
  return (
    <Panel title="Waste and fee">
      <ul className="divide-y divide-base-300">
        {request.items.map((item) => {
          const weight = item.actualWeight ?? item.estimatedWeight;
          return (
            <li key={item._id} className="flex flex-wrap items-start gap-x-4 gap-y-2 py-4 first:pt-0">
              {item.image && <Image src={item.image} alt="" width={84} height={56} unoptimized={skipOptimizer(item.image)} className="h-14 w-21 rounded-md object-cover" />}
              <div className="min-w-40 grow basis-0">
                <p className="font-bold">{item.name}</p>
                <p className="text-[0.9375rem] text-soft">Estimated {kg(item.estimatedWeight)}{item.actualWeight !== undefined && <>, collected <strong className="text-ink">{kg(item.actualWeight)}</strong></>}</p>
                {item.description && <p className="mt-1 text-[0.9375rem] wrap-anywhere">{item.description}</p>}
                {item.wasteImage && <a href={item.wasteImage} target="_blank" rel="noreferrer" className="mt-1 inline-block text-[0.9375rem] font-semibold text-primary underline underline-offset-4">View waste photo</a>}
              </div>
              <div className="text-right tabular-nums">
                <p className="font-bold">{money(sum([weight * item.unitPrice]))}</p>
                <p className="text-[0.9375rem] text-soft">{money(item.unitPrice)} per kg</p>
              </div>
            </li>
          );
        })}
      </ul>
      <dl className="flex flex-col gap-2 border-t border-base-300 pt-4 tabular-nums">
        <div className="flex justify-between gap-4 text-soft"><dt>Total weight</dt><dd>{kg(sum(request.items.map((i) => i.actualWeight ?? i.estimatedWeight)))}{!weighed && " estimated"}</dd></div>
        <div className="flex justify-between gap-4 text-soft"><dt>Estimated fee</dt><dd>{money(request.estimatedFee)}</dd></div>
        <div className="flex justify-between gap-4 text-xl font-bold"><dt>Final fee</dt><dd>{request.finalFee === undefined ? <span className="text-base font-normal text-soft">Set after weighing</span> : money(request.finalFee)}</dd></div>
      </dl>
    </Panel>
  );
}

function Recycling({ request }: { request: CollectionRequest }) {
  const processed = request.items.filter((i) => i.recycling?.status === "PROCESSED");
  if (!processed.length) return null;
  const recycled = sum(processed.map((i) => i.recycling.recyclableWeight ?? 0));
  const total = sum(processed.map((i) => i.actualWeight ?? 0));
  return (
    <Panel title="Recycling summary">
      <p className="text-lg"><strong>{kg(recycled)}</strong> of {kg(total)} was recycled{total > 0 && ` (${Math.round((recycled / total) * 100)}%)`}.</p>
      <ul className="mt-4 divide-y divide-base-300 border-t border-base-300">
        {request.items.map((i) => (
          <li key={i._id} className="flex flex-wrap justify-between gap-x-6 gap-y-1 py-3">
            <div>
              <p className="font-bold">{i.name}</p>
              {i.recycling?.centerName && <p className="text-[0.9375rem] text-soft">Sent to {i.recycling.centerName}</p>}
              {i.recycling?.notes && <p className="text-[0.9375rem] wrap-anywhere">{i.recycling.notes}</p>}
            </div>
            {i.recycling?.status === "PROCESSED" ? (
              <p className="tabular-nums">{kg(i.recycling.recyclableWeight ?? 0)} recycled, {kg(i.recycling.nonRecyclableWeight ?? 0)} not</p>
            ) : (
              <p className="text-soft">Not sorted yet</p>
            )}
          </li>
        ))}
      </ul>
    </Panel>
  );
}

/** The same request, shown to all three roles. Each page passes in the actions its role may take. */
export function RequestView({ request, role, back, actions, extra }: { request: CollectionRequest; role: Role; back: { href: string; label: string }; actions?: ReactNode; extra?: ReactNode }) {
  const { pickup, schedule, pickupRecord, customer, operator } = request;
  const ended = request.rejectionReason ?? request.cancelReason;
  return (
    <>
      <PageHeader title={request.requestNumber} text={`Requested on ${dateTime(request.createdAt)}`} back={back}>
        <StatusBadge status={request.status} />
        <PaymentBadge status={request.paymentStatus} />
      </PageHeader>
      <div className="grid items-start gap-6 xl:grid-cols-[1fr_22rem]">
        <div className="flex min-w-0 flex-col gap-6">
          {ended && (
            <div className="rounded-box bg-[#fbe4df] px-5 py-4 text-[#93290f]">
              <p className="font-bold">{request.status === "REJECTED" ? "Why this was rejected" : "Why this was cancelled"}</p>
              <p className="wrap-anywhere">{ended}</p>
            </div>
          )}
          {actions}
          <Items request={request} />
          <Recycling request={request} />
          <Panel title="Pickup">
            <Facts
              items={[
                ["Address", `${pickup.address}, ${pickup.areaName}, ${pickup.city}`],
                ["Preferred time", `${day(pickup.preferredDate)}, ${slot(pickup.timeSlot)}`],
                ["Confirmed pickup", schedule ? `${day(schedule.date)}, ${slot(schedule.timeSlot)}` : "Not confirmed yet"],
                ["Collected on", pickupRecord && date(pickupRecord.collectedAt)],
                ["Instructions", pickup.instructions],
                ["Collection notes", pickupRecord?.notes],
              ]}
            />
            {pickupRecord?.proofImage && (
              <a href={pickupRecord.proofImage} target="_blank" rel="noreferrer" className="mt-5 inline-block">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={pickupRecord.proofImage} alt="Collection proof" className="h-40 rounded-lg object-cover" />
              </a>
            )}
          </Panel>
          {extra}
        </div>
        <div className="flex min-w-0 flex-col gap-6">
          <Panel title="Progress"><Timeline request={request} /></Panel>
          {role !== "customer" && (
            <Panel title="Customer">
              <Facts className="" items={[["Name", customer.name], ["Phone", customer.phone && <a className="text-primary underline underline-offset-4" href={`tel:${customer.phone}`}>{customer.phone}</a>], ["Email", customer.email]]} />
            </Panel>
          )}
          {role !== "operator" && (
            <Panel title="Operator">
              {operator ? <Facts className="" items={[["Name", operator.name], ["Phone", operator.phone && <a className="text-primary underline underline-offset-4" href={`tel:${operator.phone}`}>{operator.phone}</a>]]} /> : <p className="text-soft">{["REJECTED", "CANCELLED"].includes(request.status) ? "No operator was assigned." : "An operator will be assigned when the request is approved."}</p>}
            </Panel>
          )}
        </div>
      </div>
    </>
  );
}
