import type { QueryFilter, Types } from "mongoose";
import type { z } from "zod";
import { RequestModel, type RequestDoc } from "../models/request.js";
import type { UserDoc } from "../models/user.js";
import { BEFORE_COLLECTION, type RequestStatus } from "./constants.js";
import { conflict } from "./http.js";
import { contains, pageOf, sortBy } from "./list.js";
import type { requestListQuery } from "./schemas.js";

type Actor = Pick<UserDoc, "name" | "role">;

/**
 * Every status change goes through here. The current status is part of the update filter, so two people
 * acting on the same request at once cannot both succeed.
 */
export async function transition(
  request: Pick<RequestDoc, "_id">,
  from: RequestStatus[],
  to: RequestStatus,
  actor: Actor,
  options: { set?: Record<string, unknown>; unset?: string[]; note?: string; where?: Record<string, unknown> } = {},
): Promise<RequestDoc> {
  const updated = await RequestModel.findOneAndUpdate(
    { _id: request._id, status: { $in: from }, ...options.where },
    {
      $set: { ...options.set, status: to },
      ...(options.unset?.length ? { $unset: Object.fromEntries(options.unset.map((k) => [k, 1])) } : {}),
      $push: { statusHistory: { status: to, at: new Date(), by: `${actor.name} (${actor.role})`, note: options.note } },
    },
    { returnDocument: "after", runValidators: true },
  );
  if (updated) return updated;
  const current = await RequestModel.findById(request._id, "status").lean();
  throw conflict(`This cannot be done while the request is ${current?.status.replace("_", " ").toLowerCase() ?? "missing"}.`, "INVALID_STATUS");
}

export const canCancel = (status: RequestStatus) => BEFORE_COLLECTION.includes(status);

export async function listRequests(scope: Record<string, unknown>, query: z.infer<typeof requestListQuery>) {
  const filter: QueryFilter<RequestDoc> = { ...scope };
  if (query.q) {
    filter.$or = [{ requestNumber: contains(query.q) }, { "customer.name": contains(query.q) }, { "pickup.address": contains(query.q) }];
  }
  if (query.status) filter.status = query.status;
  if (query.paymentStatus) filter.paymentStatus = query.paymentStatus;
  if (query.areaId) filter["pickup.areaId"] = query.areaId;
  if (query.categoryId) filter["items.categoryId"] = query.categoryId;
  if (query.operatorId) filter["operator.id"] = query.operatorId;
  if (query.from || query.to) {
    filter["pickup.preferredDate"] = { ...(query.from && { $gte: query.from }), ...(query.to && { $lte: query.to }) };
  }
  const sort = sortBy(query.sort === "preferredDate" ? "pickup.preferredDate" : query.sort, query.order);
  const [items, total] = await Promise.all([
    RequestModel.find(filter, "-statusHistory").sort(sort).skip((query.page - 1) * query.limit).limit(query.limit).lean(),
    RequestModel.countDocuments(filter),
  ]);
  return pageOf(items, total, query.page, query.limit);
}

export const requestLink = {
  customer: (id: Types.ObjectId) => `/dashboard/requests/${id}`,
  operator: (id: Types.ObjectId) => `/operator/requests/${id}`,
  admin: (id: Types.ObjectId) => `/admin/requests/${id}`,
};
