import { Ban, Check, CircleCheck, CircleDashed, Clock, CalendarCheck, PackageCheck, ReceiptText, TriangleAlert, Truck, type LucideIcon } from "lucide-react";
import type { PaymentStatus, RequestStatus } from "@/lib/types";

type Look = { label: string; icon: LucideIcon; className: string };

export const REQUEST_LOOK: Record<RequestStatus, Look> = {
  REQUESTED: { label: "Requested", icon: Clock, className: "bg-hivis-soft text-[#6b4a00]" },
  APPROVED: { label: "Approved", icon: Check, className: "bg-[#e0eefa] text-[#174f7a]" },
  SCHEDULED: { label: "Scheduled", icon: CalendarCheck, className: "bg-[#e0eefa] text-[#174f7a]" },
  COLLECTED: { label: "Collected", icon: Truck, className: "bg-[#dcf0e5] text-[#07563a]" },
  AWAITING_PAYMENT: { label: "Awaiting payment", icon: ReceiptText, className: "bg-hivis text-ink" },
  PAID: { label: "Paid", icon: CircleCheck, className: "bg-[#dcf0e5] text-[#07563a]" },
  COMPLETED: { label: "Completed", icon: PackageCheck, className: "bg-primary text-white" },
  REJECTED: { label: "Rejected", icon: TriangleAlert, className: "bg-[#fbe4df] text-[#93290f]" },
  CANCELLED: { label: "Cancelled", icon: Ban, className: "bg-base-300 text-soft" },
};
const PAYMENT_LOOK: Record<PaymentStatus, Look> = {
  UNPAID: { label: "Unpaid", icon: CircleDashed, className: "bg-base-300 text-soft" },
  PENDING: { label: "Payment pending", icon: Clock, className: "bg-hivis-soft text-[#6b4a00]" },
  PAID: { label: "Paid", icon: CircleCheck, className: "bg-[#dcf0e5] text-[#07563a]" },
  FAILED: { label: "Payment failed", icon: TriangleAlert, className: "bg-[#fbe4df] text-[#93290f]" },
};

function Badge({ look }: { look: Look }) {
  const Icon = look.icon;
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-sm leading-tight font-semibold whitespace-nowrap ${look.className}`}>
      <Icon className="size-3.5" aria-hidden />
      {look.label}
    </span>
  );
}
export const StatusBadge = ({ status }: { status: RequestStatus }) => <Badge look={REQUEST_LOOK[status]} />;
export const PaymentBadge = ({ status }: { status: PaymentStatus }) => <Badge look={PAYMENT_LOOK[status]} />;
export const ActiveBadge = ({ active }: { active: boolean }) => (
  <Badge
    look={
      active
        ? { label: "Active", icon: CircleCheck, className: "bg-[#dcf0e5] text-[#07563a]" }
        : { label: "Inactive", icon: Ban, className: "bg-base-300 text-soft" }
    }
  />
);
