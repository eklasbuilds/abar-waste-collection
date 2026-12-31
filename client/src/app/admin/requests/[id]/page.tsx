"use client";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useState } from "react";
import { Panel } from "@/components/dashboard/page-header";
import { RequestView } from "@/components/dashboard/request-view";
import { useRequest, useRequestAction } from "@/components/dashboard/use-request";
import { PaymentBadge } from "@/components/ui/badges";
import { ConfirmDialog } from "@/components/ui/dialog";
import { SelectField, SubmitButton, TextArea } from "@/components/ui/form";
import { ErrorState, PageSkeleton } from "@/components/ui/states";
import { api } from "@/lib/api";
import { dateTime, money, payMethod } from "@/lib/format";
import type { CollectionRequest, Operator, Page } from "@/lib/types";

type Dialog = "reject" | "cancel" | "delete" | undefined;

export default function AdminRequestPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const queryClient = useQueryClient();
  const { data: request, error, refetch } = useRequest("admin", id);
  const action = useRequestAction("admin", id);
  const [dialog, setDialog] = useState<Dialog>();
  const [reason, setReason] = useState("");
  const [reasonError, setReasonError] = useState<string>();
  if (error) return <ErrorState error={error} onRetry={() => refetch()} />;
  if (!request) return <PageSkeleton />;

  const open = (d: Dialog) => {
    setReason("");
    setReasonError(undefined);
    setDialog(d);
  };
  const beforeCollection = ["REQUESTED", "APPROVED", "SCHEDULED"].includes(request.status);
  const deletable = ["REJECTED", "CANCELLED"].includes(request.status) && !request.payments?.length && !request.pickupRecord;
  const end = (path: "/reject" | "/cancel", success: string) => {
    if (path === "/reject" && reason.trim().length < 5) return setReasonError("Explain why, in at least 5 characters.");
    action.mutate({ path, body: { reason: reason.trim() || undefined }, success }, { onSettled: () => setDialog(undefined) });
  };

  return (
    <>
      <RequestView
        request={request}
        role="admin"
        back={{ href: "/admin/requests", label: "Collection requests" }}
        actions={beforeCollection && <Assign key={request.operator?.id} request={request} action={action} onReject={() => open("reject")} onCancel={() => open("cancel")} />}
        extra={
          <>
            {Boolean(request.payments?.length) && (
              <Panel title="Payments">
                <ul className="divide-y divide-base-300">
                  {request.payments!.map((p) => (
                    <li key={p._id} className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 py-3 first:pt-0 last:pb-0">
                      <div className="min-w-0">
                        <p className="font-bold">{money(p.amount)}{p.method && ` by ${payMethod(p.method)}`}</p>
                        <p className="text-[0.9375rem] break-all text-soft">{p.tranId}, {dateTime(p.paidAt ?? p.createdAt)}</p>
                        {p.failureReason && <p className={`text-[0.9375rem] ${p.needsRefund ? "font-bold text-error" : ""}`}>{p.failureReason}</p>}
                      </div>
                      <PaymentBadge status={p.status} />
                    </li>
                  ))}
                </ul>
              </Panel>
            )}
            {deletable && <button type="button" className="btn self-start btn-outline btn-error" onClick={() => open("delete")}>Delete request</button>}
          </>
        }
      />
      <ConfirmDialog open={dialog === "reject"} onClose={() => setDialog(undefined)} title="Reject this request?" action="Reject request" busy={action.isPending} onConfirm={() => end("/reject", "Request rejected. The customer has been notified.")}>
        <p>{request.customer.name} will see your reason.</p>
        <TextArea label="Reason" maxLength={300} value={reason} error={reasonError} onChange={(e) => setReason(e.target.value)} />
      </ConfirmDialog>
      <ConfirmDialog open={dialog === "cancel"} onClose={() => setDialog(undefined)} title="Cancel this request?" action="Cancel request" busy={action.isPending} onConfirm={() => end("/cancel", "Request cancelled.")}>
        <p>Use this when the customer has asked you to call the pickup off. It cannot be undone.</p>
        <TextArea label="Reason" optional maxLength={300} value={reason} onChange={(e) => setReason(e.target.value)} />
      </ConfirmDialog>
      <ConfirmDialog
        open={dialog === "delete"}
        onClose={() => setDialog(undefined)}
        title="Delete this request?"
        action="Delete request"
        busy={action.isPending}
        onConfirm={() =>
          action.mutate({ path: "", method: "DELETE", success: "Request deleted." }, {
            onSuccess: () => {
              router.replace("/admin/requests");
              for (const key of ["list", "stats"]) void queryClient.invalidateQueries({ queryKey: [key] });
            },
            onError: () => setDialog(undefined),
          })
        }
      >
        <p>{request.requestNumber} will be removed for good, and the customer will no longer see it.</p>
      </ConfirmDialog>
    </>
  );
}

function Assign({ request, action, onReject, onCancel }: { request: CollectionRequest; action: ReturnType<typeof useRequestAction>; onReject: () => void; onCancel: () => void }) {
  const isNew = request.status === "REQUESTED";
  const [operatorId, setOperatorId] = useState("");
  const [error, setError] = useState<string>();
  const { data, isPending } = useQuery({ queryKey: ["operators", "active"], queryFn: () => api<Page<Operator>>("/admin/operators?active=true&limit=50&sort=name&order=asc") });
  const operators = data?.items.filter((o) => o._id !== request.operator?.id) ?? [];
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!operatorId) return setError("Choose an operator.");
    action.mutate({ path: isNew ? "/approve" : "/reassign", body: { operatorId }, success: isNew ? "Request approved and assigned." : "Operator changed." });
  };
  return (
    <Panel title={isNew ? "Approve and assign" : "Change operator"}>
      {request.status === "SCHEDULED" && <p className="-mt-2 mb-4 text-soft">The new operator will need to confirm a pickup time again.</p>}
      <form className="flex flex-wrap items-start gap-3" onSubmit={submit}>
        <SelectField className="min-w-60 grow" label="Operator" value={operatorId} error={error} disabled={isPending} onChange={(e) => { setOperatorId(e.target.value); setError(undefined); }}>
          <option value="">{isPending ? "Loading operators" : operators.length ? "Choose an operator" : "No other active operators"}</option>
          {operators.map((o) => <option key={o._id} value={o._id}>{o.name} ({o.openCount} open)</option>)}
        </SelectField>
        <SubmitButton busy={action.isPending} className="mt-8 btn-primary">{isNew ? "Approve request" : "Reassign"}</SubmitButton>
      </form>
      {!isPending && !operators.length && isNew && <p className="mt-3">Add one on the <Link href="/admin/operators" className="font-semibold text-primary underline underline-offset-4">operators page</Link> first.</p>}
      <div className="mt-5 flex flex-wrap gap-3 border-t border-base-300 pt-5">
        <button type="button" className="btn btn-outline btn-error btn-sm" onClick={onReject}>Reject request</button>
        <button type="button" className="btn btn-ghost btn-sm" onClick={onCancel}>Cancel for the customer</button>
      </div>
    </Panel>
  );
}
