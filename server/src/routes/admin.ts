import { Router } from "express";
import mongoose, { type Model } from "mongoose";
import type { z } from "zod";
import { createStaffAccount, deleteAccount, revokeSessions, setPassword } from "../auth.js";
import { Area, Category, RecyclingCenter } from "../models/catalog.js";
import { Notification } from "../models/notification.js";
import { Payment } from "../models/payment.js";
import { RequestModel } from "../models/request.js";
import { UserModel } from "../models/user.js";
import { loadOwnedRequest, requireAuth, requireRole } from "../middleware/auth.js";
import { BEFORE_COLLECTION } from "../lib/constants.js";
import { badRequest, conflict, notFound } from "../lib/http.js";
import { contains, pageOf, sortBy } from "../lib/list.js";
import { notify } from "../lib/notify.js";
import { listRequests, requestLink, transition } from "../lib/requests.js";
import {
  areaSchema,
  assignSchema,
  cancelSchema,
  catalogListQuery,
  categorySchema,
  centerSchema,
  idParams,
  operatorSchema,
  operatorUpdateSchema,
  rejectSchema,
  requestListQuery,
} from "../lib/schemas.js";
import { adminStats, operatorStats } from "../lib/stats.js";

export const adminRoutes = Router();
adminRoutes.use(requireAuth, requireRole("admin"));

adminRoutes.get("/stats", async (_req, res) => {
  res.json(await adminStats());
});

/* ---------- Categories, areas and recycling centers share one set of CRUD rules ---------- */

function catalogRoutes(path: string, label: string, model: Model<any>, schema: z.ZodObject, usedIn: string, searchFields: string[]) {
  const saveError = (error: unknown): never => {
    if (error instanceof mongoose.mongo.MongoServerError && error.code === 11000) {
      throw conflict(`That name is already used by another ${label.toLowerCase()}.`, "DUPLICATE");
    }
    throw error;
  };

  adminRoutes.get(path, async (req, res) => {
    const query = catalogListQuery.parse(req.query);
    const filter = {
      ...(query.active && { isActive: query.active === "true" }),
      ...(query.q && { $or: searchFields.map((f) => ({ [f]: contains(query.q!) })) }),
    };
    const [items, total] = await Promise.all([
      model.find(filter).collation({ locale: "en" }).sort(sortBy(query.sort, query.order)).skip((query.page - 1) * query.limit).limit(query.limit).lean(),
      model.countDocuments(filter),
    ]);
    // usageCount tells the UI whether to offer delete or only deactivate
    const usage = await RequestModel.aggregate<{ _id: unknown; count: number }>([
      { $match: { [usedIn]: { $in: items.map((i) => i._id) } } },
      ...(usedIn.startsWith("items.") ? [{ $unwind: "$items" }] : []),
      { $group: { _id: `$${usedIn}`, requests: { $addToSet: "$_id" } } },
      { $project: { count: { $size: "$requests" } } },
    ]);
    const counts = new Map(usage.map((u) => [String(u._id), u.count]));
    res.json(pageOf(items.map((i) => ({ ...i, usageCount: counts.get(String(i._id)) ?? 0 })), total, query.page, query.limit));
  });

  adminRoutes.get(`${path}/:id`, async (req, res) => {
    const item = await model.findById(idParams.parse(req.params).id).lean();
    if (!item) throw notFound(label);
    res.json(item);
  });

  adminRoutes.post(path, async (req, res) => {
    const created = await model.create(schema.parse(req.body)).catch(saveError);
    res.status(201).json(created);
  });

  adminRoutes.patch(`${path}/:id`, async (req, res) => {
    const { id } = idParams.parse(req.params);
    const body = schema.partial().parse(req.body);
    // partial() still applies defaults, so keep only the fields that were actually sent
    const changes = Object.fromEntries(Object.entries(body).filter(([key]) => key in req.body));
    const updated = await model.findByIdAndUpdate(id, { $set: changes }, { returnDocument: "after", runValidators: true }).catch(saveError);
    if (!updated) throw notFound(label);
    res.json(updated);
  });

  adminRoutes.delete(`${path}/:id`, async (req, res) => {
    const { id } = idParams.parse(req.params);
    const used = await RequestModel.countDocuments({ [usedIn]: id });
    if (used) throw conflict(`This ${label.toLowerCase()} is used in ${used} request${used === 1 ? "" : "s"}. Deactivate it instead.`, "IN_USE");
    if (!(await model.findByIdAndDelete(id))) throw notFound(label);
    res.json({ ok: true });
  });
}

catalogRoutes("/categories", "Category", Category, categorySchema, "items.categoryId", ["name", "description", "examples"]);
catalogRoutes("/areas", "Area", Area, areaSchema, "pickup.areaId", ["name", "city"]);
catalogRoutes("/recycling-centers", "Recycling center", RecyclingCenter, centerSchema, "items.recycling.centerId", ["name", "address"]);

/* ---------- Operators ---------- */

const OPERATOR_FIELDS = "name email phone image isActive mustChangePassword createdAt";
const findOperator = async (id: string) => {
  const operator = await UserModel.findOne({ _id: id, role: "operator" }, OPERATOR_FIELDS).lean();
  if (!operator) throw notFound("Operator");
  return operator;
};

adminRoutes.get("/operators", async (req, res) => {
  const query = catalogListQuery.parse(req.query);
  const filter = {
    role: "operator" as const,
    ...(query.active && { isActive: query.active === "true" ? { $ne: false } : false }),
    ...(query.q && { $or: ["name", "email", "phone"].map((f) => ({ [f]: contains(query.q!) })) }),
  };
  const [operators, total] = await Promise.all([
    UserModel.find(filter, OPERATOR_FIELDS)
      .collation({ locale: "en" })
      .sort(sortBy(query.sort === "name" ? "name" : "createdAt", query.order))
      .skip((query.page - 1) * query.limit)
      .limit(query.limit)
      .lean(),
    UserModel.countDocuments(filter),
  ]);
  const load = await RequestModel.aggregate<{ _id: unknown; assigned: number; open: number }>([
    { $match: { "operator.id": { $in: operators.map((o) => o._id) } } },
    {
      $group: {
        _id: "$operator.id",
        assigned: { $sum: 1 },
        open: { $sum: { $cond: [{ $in: ["$status", ["COMPLETED", "CANCELLED", "REJECTED"]] }, 0, 1] } },
      },
    },
  ]);
  const byId = new Map(load.map((l) => [String(l._id), l]));
  const items = operators.map((o) => {
    const l = byId.get(String(o._id));
    return { ...o, assignedCount: l?.assigned ?? 0, openCount: l?.open ?? 0 };
  });
  res.json(pageOf(items, total, query.page, query.limit));
});

adminRoutes.post("/operators", async (req, res) => {
  const input = operatorSchema.parse(req.body);
  if (await UserModel.exists({ email: input.email })) {
    throw conflict("An account with this email already exists.", "DUPLICATE");
  }
  const { id } = await createStaffAccount({ ...input, role: "operator", mustChangePassword: true });
  res.status(201).json(await findOperator(id));
});

adminRoutes.get("/operators/:id", async (req, res) => {
  const { id } = idParams.parse(req.params);
  const operator = await findOperator(id);
  const [stats, recent] = await Promise.all([
    operatorStats(operator._id),
    RequestModel.find({ "operator.id": operator._id }, "-statusHistory").sort({ createdAt: -1 }).limit(10).lean(),
  ]);
  res.json({ ...operator, stats, recent });
});

adminRoutes.patch("/operators/:id", async (req, res) => {
  const { id } = idParams.parse(req.params);
  const { password, ...changes } = operatorUpdateSchema.parse(req.body);
  const operator = await findOperator(id);
  if (changes.isActive === false && operator.isActive !== false) {
    const open = await RequestModel.countDocuments({
      "operator.id": operator._id,
      status: { $nin: ["COMPLETED", "CANCELLED", "REJECTED"] },
    });
    // Only the assigned operator can finish a request, so deactivating them now would strand it.
    if (open) throw conflict(`This operator still has ${open} open request${open === 1 ? "" : "s"}. Reassign or finish them first.`, "HAS_OPEN_REQUESTS");
  }
  await UserModel.updateOne({ _id: id }, { $set: { ...changes, ...(password && { mustChangePassword: true }) } });
  if (password) await setPassword(id, password);
  if (changes.isActive === false) await revokeSessions(id);
  res.json(await findOperator(id));
});

adminRoutes.delete("/operators/:id", async (req, res) => {
  const { id } = idParams.parse(req.params);
  await findOperator(id);
  const used = await RequestModel.countDocuments({ "operator.id": id });
  if (used) throw conflict(`This operator has ${used} collection record${used === 1 ? "" : "s"}. Deactivate the account instead.`, "IN_USE");
  await deleteAccount(id);
  await Notification.deleteMany({ userId: id });
  res.json({ ok: true });
});

/* ---------- Collection requests ---------- */

adminRoutes.get("/requests", async (req, res) => {
  res.json(await listRequests({}, requestListQuery.parse(req.query)));
});

adminRoutes.use("/requests/:id", loadOwnedRequest);

adminRoutes.get("/requests/:id", async (_req, res) => {
  const { request } = res.locals;
  const payments = await Payment.find({ requestId: request._id }).sort({ createdAt: -1 }).lean();
  res.json({ ...request.toObject(), payments });
});

async function activeOperator(id: string) {
  const operator = await UserModel.findOne({ _id: id, role: "operator", isActive: { $ne: false } }).lean();
  if (!operator) throw badRequest("Choose an active operator.", { operatorId: "This operator is not active." });
  return { id: operator._id, name: operator.name, email: operator.email, phone: operator.phone, assignedAt: new Date() };
}

adminRoutes.post("/requests/:id/approve", async (req, res) => {
  const operator = await activeOperator(assignSchema.parse(req.body).operatorId);
  const { request, user } = res.locals;
  const updated = await transition(request, ["REQUESTED"], "APPROVED", user, { set: { operator }, note: `Assigned to ${operator.name}` });
  await Promise.all([
    notify(updated.customer.id, {
      type: "REQUEST_APPROVED",
      title: "Request approved",
      message: `${updated.requestNumber} was approved. ${operator.name} will confirm your pickup time.`,
      link: requestLink.customer(updated._id),
    }),
    notify(operator.id, {
      type: "REQUEST_ASSIGNED",
      title: "New pickup assigned",
      message: `${updated.requestNumber} in ${updated.pickup.areaName}. Confirm a pickup time.`,
      link: requestLink.operator(updated._id),
    }),
  ]);
  res.json(updated);
});

adminRoutes.post("/requests/:id/reassign", async (req, res) => {
  const operator = await activeOperator(assignSchema.parse(req.body).operatorId);
  const { request, user } = res.locals;
  if (request.operator?.id?.equals(operator.id)) throw badRequest("This operator is already assigned.");
  const previous = request.operator?.id;
  // The new operator has to confirm a time of their own, so a scheduled request goes back to approved.
  const updated = await transition(request, ["APPROVED", "SCHEDULED"], "APPROVED", user, {
    set: { operator },
    unset: ["schedule"],
    note: `Reassigned to ${operator.name}`,
  });
  await Promise.all([
    notify(operator.id, {
      type: "REQUEST_ASSIGNED",
      title: "New pickup assigned",
      message: `${updated.requestNumber} in ${updated.pickup.areaName}. Confirm a pickup time.`,
      link: requestLink.operator(updated._id),
    }),
    notify(previous, {
      type: "REQUEST_REASSIGNED",
      title: "Pickup reassigned",
      message: `${updated.requestNumber} has moved to another operator.`,
      link: "/operator/requests",
    }),
    notify(updated.customer.id, {
      type: "REQUEST_REASSIGNED",
      title: "New operator assigned",
      message: `${operator.name} is now handling ${updated.requestNumber} and will confirm your pickup time.`,
      link: requestLink.customer(updated._id),
    }),
  ]);
  res.json(updated);
});

adminRoutes.post("/requests/:id/reject", async (req, res) => {
  const { reason } = rejectSchema.parse(req.body);
  const { request, user } = res.locals;
  const updated = await transition(request, BEFORE_COLLECTION, "REJECTED", user, { set: { rejectionReason: reason }, note: reason });
  const message = { type: "REQUEST_REJECTED", title: "Request rejected" };
  await Promise.all([
    notify(updated.customer.id, { ...message, message: `${updated.requestNumber}: ${reason}`, link: requestLink.customer(updated._id) }),
    notify(updated.operator?.id, { ...message, message: `${updated.requestNumber} no longer needs a pickup.`, link: requestLink.operator(updated._id) }),
  ]);
  res.json(updated);
});

adminRoutes.post("/requests/:id/cancel", async (req, res) => {
  const { reason } = cancelSchema.parse(req.body ?? {});
  const { request, user } = res.locals;
  const updated = await transition(request, BEFORE_COLLECTION, "CANCELLED", user, { set: { cancelReason: reason }, note: reason });
  const message = { type: "REQUEST_CANCELLED", title: "Request cancelled", message: `${updated.requestNumber} was cancelled by an admin.${reason ? ` ${reason}` : ""}` };
  await Promise.all([
    notify(updated.customer.id, { ...message, link: requestLink.customer(updated._id) }),
    notify(updated.operator?.id, { ...message, link: requestLink.operator(updated._id) }),
  ]);
  res.json(updated);
});

adminRoutes.delete("/requests/:id", async (_req, res) => {
  const { request } = res.locals;
  if (request.pickupRecord || (await Payment.exists({ requestId: request._id }))) {
    throw conflict("Requests with collection or payment records cannot be deleted.", "HAS_RECORDS");
  }
  if (!["REJECTED", "CANCELLED"].includes(request.status)) {
    throw conflict("Reject or cancel this request before deleting it.", "INVALID_STATUS");
  }
  await RequestModel.deleteOne({ _id: request._id, pickupRecord: { $exists: false } });
  res.json({ ok: true });
});
