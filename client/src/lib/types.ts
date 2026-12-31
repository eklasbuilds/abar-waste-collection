export type Role = "customer" | "operator" | "admin";

export const REQUEST_STATUSES = ["REQUESTED", "APPROVED", "SCHEDULED", "COLLECTED", "AWAITING_PAYMENT", "PAID", "COMPLETED", "REJECTED", "CANCELLED"] as const;
export type RequestStatus = (typeof REQUEST_STATUSES)[number];
export const PAYMENT_STATUSES = ["UNPAID", "PENDING", "PAID", "FAILED"] as const;
export type PaymentStatus = (typeof PAYMENT_STATUSES)[number];
export const TIME_SLOTS = ["08:00-10:00", "10:00-12:00", "12:00-14:00", "14:00-16:00", "16:00-18:00"] as const;

export interface User {
  _id: string;
  name: string;
  email: string;
  phone?: string;
  address?: string;
  image?: string | null;
  role: Role;
  isActive?: boolean;
  mustChangePassword?: boolean;
  createdAt: string;
}
export interface SessionUser {
  id: string;
  name: string;
  email: string;
  image?: string | null;
  role: Role;
  mustChangePassword?: boolean;
}
export interface Category {
  _id: string;
  name: string;
  description: string;
  image: string;
  examples: string[];
  pricePerKg: number;
  isActive: boolean;
  usageCount?: number;
}
export interface Area {
  _id: string;
  name: string;
  city: string;
  description: string;
  isActive: boolean;
  usageCount?: number;
}
export interface Center {
  _id: string;
  name: string;
  address: string;
  description: string;
  isActive: boolean;
  usageCount?: number;
}
export interface Operator extends User {
  assignedCount: number;
  openCount: number;
}
interface Person {
  id: string;
  name: string;
  email: string;
  phone?: string;
}
export interface RequestItem {
  _id: string;
  categoryId: string;
  name: string;
  image?: string;
  unitPrice: number;
  estimatedWeight: number;
  description?: string;
  wasteImage?: string;
  actualWeight?: number;
  recycling: {
    status: "PENDING" | "PROCESSED";
    recyclableWeight?: number;
    nonRecyclableWeight?: number;
    centerId?: string;
    centerName?: string;
    notes?: string;
    processedAt?: string;
  };
}
export interface Payment {
  _id: string;
  tranId: string;
  requestId: string;
  requestNumber: string;
  amount: number;
  currency: string;
  status: "PENDING" | "PAID" | "FAILED";
  method?: string;
  gateway: string;
  bankTranId?: string;
  failureReason?: string;
  needsRefund?: boolean;
  paidAt?: string;
  createdAt: string;
}
export interface CollectionRequest {
  _id: string;
  requestNumber: string;
  customer: Person;
  operator?: Person;
  items: RequestItem[];
  pickup: { address: string; areaName: string; city: string; preferredDate: string; timeSlot: string; instructions?: string };
  schedule?: { date: string; timeSlot: string };
  pickupRecord?: { collectedAt: string; notes?: string; proofImage?: string };
  estimatedFee: number;
  finalFee?: number;
  status: RequestStatus;
  paymentStatus: PaymentStatus;
  rejectionReason?: string;
  cancelReason?: string;
  statusHistory?: { status: RequestStatus; at: string; by: string; note?: string }[];
  payments?: Payment[];
  createdAt: string;
}
export interface Page<T> {
  items: T[];
  total: number;
  page: number;
  limit: number;
  pages: number;
}
export interface Notification {
  _id: string;
  type: string;
  title: string;
  message: string;
  link?: string;
  read: boolean;
  createdAt: string;
}
type StatusCount = { status: RequestStatus; count: number };
type CategoryWeight = { name: string; weight: number; pickups: number };

export interface CustomerStats {
  totalRequests: number;
  pendingRequests: number;
  scheduledPickups: number;
  completedCollections: number;
  totalWaste: number;
  totalRecycled: number;
  totalPaid: number;
  statuses: StatusCount[];
  recent: CollectionRequest[];
}
export interface OperatorStats {
  totalAssigned: number;
  newAssigned: number;
  scheduledPickups: number;
  collected: number;
  awaitingRecycling: number;
  completed: number;
  totalWaste: number;
  statuses: StatusCount[];
  byCategory: CategoryWeight[];
  monthly: { month: string; weight: number; count: number }[];
}
export interface AdminStats {
  totalCustomers: number;
  totalOperators: number;
  totalRequests: number;
  pendingRequests: number;
  scheduledPickups: number;
  completedRequests: number;
  totalWaste: number;
  totalRecycled: number;
  totalNonRecyclable: number;
  totalRevenue: number;
  statuses: StatusCount[];
  byCategory: CategoryWeight[];
  byArea: { area: string; city: string; requests: number; completed: number; weight: number; revenue: number }[];
  byCenter: { name: string; loads: number; received: number; recyclable: number; recoveryRate: number }[];
  monthlyRequests: { month: string; count: number }[];
  monthlyWaste: { month: string; weight: number; count: number }[];
  monthlyRevenue: { month: string; revenue: number }[];
}
