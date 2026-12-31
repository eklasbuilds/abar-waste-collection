"use client";
import { useMutation } from "@tanstack/react-query";
import { useParams } from "next/navigation";
import { useState } from "react";
import { RequestView } from "@/components/dashboard/request-view";
import { useRequest, useRequestAction } from "@/components/dashboard/use-request";
import { ConfirmDialog } from "@/components/ui/dialog";
import { TextArea } from "@/components/ui/form";
import { ErrorState, PageSkeleton } from "@/components/ui/states";
import { api } from "@/lib/api";
import { money } from "@/lib/format";

export default function RequestDetailsPage() {
  const { id } = useParams<{ id: string }>();
  const { data: request, error, refetch } = useRequest("customer", id);
  const action = useRequestAction("customer", id);
  const [cancelling, setCancelling] = useState(false);
  const [reason, setReason] = useState("");
  const pay = useMutation({
    mutationFn: () => api<{ url: string }>("/payments/initiate", { method: "POST", body: { requestId: id } }),
    onSuccess: ({ url }) => window.location.assign(url),
    onError: () => refetch(),
  });
  if (error) return <ErrorState error={error} onRetry={() => refetch()} />;
  if (!request) return <PageSkeleton />;

  const retrying = request.payments?.some((p) => p.status === "FAILED");
  return (
    <>
      <RequestView
        request={request}
        role="customer"
        back={{ href: "/dashboard/requests", label: "My requests" }}
        actions={
          request.status === "AWAITING_PAYMENT" && (
            <div className="flex flex-wrap items-center justify-between gap-5 rounded-box bg-hivis p-6">
              <div>
                <p className="font-semibold">Final collection fee</p>
                <p className="text-4xl font-bold tracking-tight [font-stretch:112%]">{money(request.finalFee ?? 0)}</p>
                <p className="mt-1">{retrying ? "Your last payment did not go through. You have not been charged for it, and you can try again." : "Pay by card or mobile banking through SSLCommerz."}</p>
              </div>
              <button type="button" className="btn btn-neutral btn-lg" disabled={pay.isPending || pay.isSuccess} onClick={() => pay.mutate()}>
                {(pay.isPending || pay.isSuccess) && <span className="loading loading-spinner loading-sm" aria-hidden />}
                {pay.isPending || pay.isSuccess ? "Opening the gateway" : retrying ? "Try payment again" : "Pay now"}
              </button>
            </div>
          )
        }
        extra={["REQUESTED", "APPROVED", "SCHEDULED"].includes(request.status) && <button type="button" className="btn self-start btn-outline btn-error" onClick={() => setCancelling(true)}>Cancel request</button>}
      />
      <ConfirmDialog open={cancelling} onClose={() => setCancelling(false)} title="Cancel this request?" action="Cancel request" busy={action.isPending} onConfirm={() => action.mutate({ path: "/cancel", body: { reason: reason || undefined }, success: "Request cancelled." }, { onSettled: () => setCancelling(false) })}>
        <p>The pickup will not go ahead. This cannot be undone, but you can make a new request at any time.</p>
        <TextArea label="Reason" optional maxLength={300} value={reason} onChange={(e) => setReason(e.target.value)} />
      </ConfirmDialog>
    </>
  );
}
