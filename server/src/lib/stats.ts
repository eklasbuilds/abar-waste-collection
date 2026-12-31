import type { PipelineStage, Types } from "mongoose";
import { Payment } from "../models/payment.js";
import { RequestModel } from "../models/request.js";
import { UserModel } from "../models/user.js";
import { TIMEZONE, type RequestStatus } from "./constants.js";
import { lastMonths } from "./dates.js";
import { round2 } from "./numbers.js";

type Row = { _id: string; count: number };
type FacetStage = PipelineStage.FacetPipelineStage;

const month = (field: string) => ({ $dateToString: { format: "%Y-%m", date: field, timezone: TIMEZONE } });
const statusCounts: FacetStage[] = [{ $group: { _id: "$status", count: { $sum: 1 } } }];
const countOf = (rows: Row[], ...statuses: RequestStatus[]) =>
  rows.filter((r) => statuses.includes(r._id as RequestStatus)).reduce((n, r) => n + r.count, 0);
const total = (rows: Row[]) => rows.reduce((n, r) => n + r.count, 0);
const toStatus = (rows: Row[]) => rows.map((r) => ({ status: r._id, count: r.count }));

const COLLECTED_OR_LATER: RequestStatus[] = ["COLLECTED", "AWAITING_PAYMENT", "PAID", "COMPLETED"];

/** Collected weight and number of pickups for each category, heaviest first. */
const wasteByCategory: FacetStage[] = [
  { $match: { status: { $in: COLLECTED_OR_LATER } } },
  { $unwind: "$items" },
  { $group: { _id: "$items.categoryId", name: { $last: "$items.name" }, weight: { $sum: "$items.actualWeight" }, pickups: { $sum: 1 } } },
  { $sort: { weight: -1 } },
  { $project: { _id: 0, name: 1, pickups: 1, weight: { $round: ["$weight", 2] } } },
];

const monthlyWaste = (from: Date): FacetStage[] => [
  { $match: { "pickupRecord.collectedAt": { $gte: from } } },
  { $group: { _id: month("$pickupRecord.collectedAt"), weight: { $sum: { $sum: "$items.actualWeight" } }, count: { $sum: 1 } } },
];

/** Adds zero rows for quiet months so charts keep an even time axis. */
function fillMonths<K extends string>(months: string[], rows: ({ _id: string } & Record<K, number>)[], ...keys: K[]) {
  return months.map((m) => {
    const row = rows.find((r) => r._id === m);
    return { month: m, ...(Object.fromEntries(keys.map((k) => [k, round2(row?.[k] ?? 0)])) as Record<K, number>) };
  });
}
const startOf = (m: string) => new Date(`${m}-01T00:00:00+06:00`);

export async function customerStats(customerId: Types.ObjectId) {
  const [[data], [paid], recent] = await Promise.all([
    RequestModel.aggregate([
      { $match: { "customer.id": customerId } },
      {
        $facet: {
          statuses: statusCounts,
          waste: [
            { $match: { status: { $in: COLLECTED_OR_LATER } } },
            { $unwind: "$items" },
            { $group: { _id: null, collected: { $sum: "$items.actualWeight" }, recycled: { $sum: "$items.recycling.recyclableWeight" } } },
          ],
        },
      },
    ]),
    Payment.aggregate([{ $match: { customerId, status: "PAID" } }, { $group: { _id: null, amount: { $sum: "$amount" } } }]),
    RequestModel.find({ "customer.id": customerId }, "-statusHistory").sort({ createdAt: -1 }).limit(5).lean(),
  ]);
  const s: Row[] = data.statuses;
  return {
    totalRequests: total(s),
    pendingRequests: countOf(s, "REQUESTED"),
    scheduledPickups: countOf(s, "SCHEDULED"),
    completedCollections: countOf(s, "COMPLETED"),
    totalWaste: round2(data.waste[0]?.collected ?? 0),
    totalRecycled: round2(data.waste[0]?.recycled ?? 0),
    totalPaid: round2(paid?.amount ?? 0),
    statuses: toStatus(s),
    recent,
  };
}

export async function operatorStats(operatorId: Types.ObjectId) {
  const months = lastMonths(6);
  const [data] = await RequestModel.aggregate([
    { $match: { "operator.id": operatorId } },
    {
      $facet: {
        statuses: statusCounts,
        byCategory: wasteByCategory,
        monthly: monthlyWaste(startOf(months[0]!)),
        weight: [{ $group: { _id: null, weight: { $sum: { $sum: "$items.actualWeight" } } } }],
      },
    },
  ]);
  const s: Row[] = data.statuses;
  return {
    totalAssigned: total(s),
    newAssigned: countOf(s, "APPROVED"),
    scheduledPickups: countOf(s, "SCHEDULED"),
    collected: countOf(s, "COLLECTED", "AWAITING_PAYMENT", "PAID"),
    awaitingRecycling: countOf(s, "PAID"),
    completed: countOf(s, "COMPLETED"),
    totalWaste: round2(data.weight[0]?.weight ?? 0),
    statuses: toStatus(s),
    byCategory: data.byCategory,
    monthly: fillMonths(months, data.monthly, "weight", "count"),
  };
}

export async function adminStats() {
  const months = lastMonths(12);
  const from = startOf(months[0]!);
  const [[data], [money], roles] = await Promise.all([
    RequestModel.aggregate([
      {
        $facet: {
          statuses: statusCounts,
          byCategory: wasteByCategory,
          monthlyWaste: monthlyWaste(from),
          monthlyRequests: [{ $match: { createdAt: { $gte: from } } }, { $group: { _id: month("$createdAt"), count: { $sum: 1 } } }],
          collected: [{ $group: { _id: null, weight: { $sum: { $sum: "$items.actualWeight" } } } }],
          recycling: [
            { $unwind: "$items" },
            { $match: { "items.recycling.status": "PROCESSED" } },
            {
              $group: {
                _id: null,
                recyclable: { $sum: "$items.recycling.recyclableWeight" },
                nonRecyclable: { $sum: "$items.recycling.nonRecyclableWeight" },
              },
            },
          ],
          byArea: [
            {
              $group: {
                _id: "$pickup.areaId",
                area: { $last: "$pickup.areaName" },
                city: { $last: "$pickup.city" },
                requests: { $sum: 1 },
                completed: { $sum: { $cond: [{ $eq: ["$status", "COMPLETED"] }, 1, 0] } },
                weight: { $sum: { $sum: "$items.actualWeight" } },
                revenue: { $sum: { $cond: [{ $eq: ["$paymentStatus", "PAID"] }, "$finalFee", 0] } },
              },
            },
            { $sort: { weight: -1, requests: -1 } },
            { $project: { _id: 0, area: 1, city: 1, requests: 1, completed: 1, weight: { $round: ["$weight", 2] }, revenue: { $round: ["$revenue", 2] } } },
          ],
          byCenter: [
            { $unwind: "$items" },
            { $match: { "items.recycling.status": "PROCESSED", "items.recycling.centerId": { $type: "objectId" } } },
            {
              $group: {
                _id: "$items.recycling.centerId",
                name: { $last: "$items.recycling.centerName" },
                loads: { $sum: 1 },
                recyclable: { $sum: "$items.recycling.recyclableWeight" },
                nonRecyclable: { $sum: "$items.recycling.nonRecyclableWeight" },
              },
            },
            { $addFields: { received: { $add: ["$recyclable", "$nonRecyclable"] } } },
            {
              $project: {
                _id: 0,
                name: 1,
                loads: 1,
                received: { $round: ["$received", 2] },
                recyclable: { $round: ["$recyclable", 2] },
                recoveryRate: { $cond: [{ $gt: ["$received", 0] }, { $round: [{ $multiply: [{ $divide: ["$recyclable", "$received"] }, 100] }, 1] }, 0] },
              },
            },
            { $sort: { received: -1 } },
          ],
        },
      },
    ]),
    Payment.aggregate([
      { $match: { status: "PAID" } },
      {
        $facet: {
          total: [{ $group: { _id: null, amount: { $sum: "$amount" } } }],
          monthly: [{ $match: { paidAt: { $gte: from } } }, { $group: { _id: month("$paidAt"), revenue: { $sum: "$amount" } } }],
        },
      },
    ]),
    UserModel.aggregate<Row>([{ $group: { _id: "$role", count: { $sum: 1 } } }]),
  ]);

  const s: Row[] = data.statuses;
  const role = (name: string) => roles.find((r) => r._id === name)?.count ?? 0;
  const recycling = data.recycling[0] ?? { recyclable: 0, nonRecyclable: 0 };
  return {
    totalCustomers: role("customer"),
    totalOperators: role("operator"),
    totalRequests: total(s),
    pendingRequests: countOf(s, "REQUESTED"),
    scheduledPickups: countOf(s, "SCHEDULED"),
    completedRequests: countOf(s, "COMPLETED"),
    totalWaste: round2(data.collected[0]?.weight ?? 0),
    totalRecycled: round2(recycling.recyclable),
    totalNonRecyclable: round2(recycling.nonRecyclable),
    totalRevenue: round2(money.total[0]?.amount ?? 0),
    statuses: toStatus(s),
    byCategory: data.byCategory,
    byArea: data.byArea,
    byCenter: data.byCenter,
    monthlyRequests: fillMonths(months, data.monthlyRequests, "count"),
    monthlyWaste: fillMonths(months, data.monthlyWaste, "weight", "count"),
    monthlyRevenue: fillMonths(months, money.monthly, "revenue"),
  };
}
