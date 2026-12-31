"use client";
import { useQuery } from "@tanstack/react-query";
import { CircleCheckBig, CircleX, Hourglass } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { EmptyState, ErrorState } from "@/components/ui/states";
import { api } from "@/lib/api";
import { money } from "@/lib/format";
import type { Payment } from "@/lib/types";

const VIEW = {
  PAID: { icon: CircleCheckBig, color: "text-primary", title: "Payment received", text: "We checked it with the gateway. Your operator can now sort and recycle your waste." },
  FAILED: { icon: CircleX, color: "text-error", title: "Payment not completed", text: "This request has not been marked as paid. You can try again from the request page." },
  PENDING: { icon: Hourglass, color: "text-[#a87400]", title: "Still checking your payment", text: "The gateway has not confirmed this payment yet. If you did pay, it usually shows up within a minute." },
};

/** Shows what the server has verified. Reaching this page never marks anything as paid. */
export default function PaymentResultPage() {
  const tranId = useSearchParams().get("tran");
  const { data, error, refetch, isFetching } = useQuery({
    queryKey: ["payment", tranId],
    enabled: Boolean(tranId),
    staleTime: 0,
    queryFn: () => api<Payment>(`/payments/${encodeURIComponent(tranId!)}/verify`, { method: "POST" }),
    refetchInterval: (q) => (q.state.data?.status === "PENDING" && q.state.dataUpdateCount < 12 ? 5000 : false),
  });
  if (!tranId) return <div className="panel"><EmptyState title="No payment to show"><Link href="/dashboard/payments" className="btn btn-primary">Payment history</Link></EmptyState></div>;
  if (error) return <ErrorState error={error} onRetry={() => refetch()} />;
  if (!data) {
    return (
      <div className="panel flex flex-col items-center gap-4 px-6 py-20" role="status">
        <span className="loading loading-spinner loading-lg text-primary" aria-hidden />
        <p className="text-lg font-bold">Checking your payment with the gateway</p>
      </div>
    );
  }
  const { icon: Icon, color, title, text } = VIEW[data.status];
  return (
    <div className="panel flex flex-col items-center gap-3 px-6 py-14 text-center" role="status">
      <Icon className={`size-14 ${color}`} aria-hidden />
      <h1 className="text-3xl">{title}</h1>
      <p className="text-4xl font-bold tracking-tight">{money(data.amount)}</p>
      <p className="max-w-md text-lg text-soft">{text}</p>
      {data.failureReason && <p className="font-semibold">{data.failureReason}</p>}
      <p className="text-[0.9375rem] break-all text-soft">Transaction {data.tranId}</p>
      <div className="mt-4 flex flex-wrap justify-center gap-3">
        <Link href={`/dashboard/requests/${data.requestId}`} className="btn btn-primary">{data.status === "FAILED" ? "Back to request to retry" : "View request"}</Link>
        {data.status === "PENDING" ? <button type="button" className="btn btn-outline" disabled={isFetching} onClick={() => refetch()}>Check again</button> : <Link href="/dashboard/payments" className="btn btn-outline">Payment history</Link>}
      </div>
    </div>
  );
}
