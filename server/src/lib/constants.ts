export const ROLES = ["customer", "operator", "admin"] as const;
export type Role = (typeof ROLES)[number];

export const REQUEST_STATUSES = [
  "REQUESTED",
  "APPROVED",
  "REJECTED",
  "SCHEDULED",
  "COLLECTED",
  "AWAITING_PAYMENT",
  "PAID",
  "COMPLETED",
  "CANCELLED",
] as const;
export type RequestStatus = (typeof REQUEST_STATUSES)[number];

/** Statuses from before the operator has picked anything up. */
export const BEFORE_COLLECTION: RequestStatus[] = ["REQUESTED", "APPROVED", "SCHEDULED"];

export const PAYMENT_STATUSES = ["UNPAID", "PENDING", "PAID", "FAILED"] as const;
export type PaymentStatus = (typeof PAYMENT_STATUSES)[number];

export const TIME_SLOTS = ["08:00-10:00", "10:00-12:00", "12:00-14:00", "14:00-16:00", "16:00-18:00"] as const;

export const TIMEZONE = "Asia/Dhaka";
export const CURRENCY = "BDT";

/** SSLCommerz refuses transactions outside this range. */
export const MIN_FEE = 10;
export const MAX_FEE = 500_000;
