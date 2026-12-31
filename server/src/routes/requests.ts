import { randomInt } from "node:crypto";
import { Router } from "express";
import mongoose from "mongoose";
import { Area, Category } from "../models/catalog.js";
import { Payment } from "../models/payment.js";
import { RequestModel } from "../models/request.js";
import { loadOwnedRequest, requireAuth, requireRole } from "../middleware/auth.js";
import { BEFORE_COLLECTION, MAX_FEE, MIN_FEE } from "../lib/constants.js";
import { checkPickupSlot, dhakaDate, readableDay } from "../lib/dates.js";
import { badRequest, conflict } from "../lib/http.js";
import { notify, notifyAdmins } from "../lib/notify.js";
import { calculateFee } from "../lib/numbers.js";
import { listRequests, requestLink, transition } from "../lib/requests.js";
import { cancelSchema, createRequestSchema, requestListQuery } from "../lib/schemas.js";
import { customerStats } from "../lib/stats.js";

export const customerRoutes = Router();
customerRoutes.use(requireAuth);

const ALPHABET = "23456789ABCDEFGHJKMNPQRSTUVWXYZ"; // no 0/O or 1/I/L to misread over the phone
const newRequestNumber = () =>
  `WC-${dhakaDate().slice(2).replaceAll("-", "")}-${Array.from({ length: 5 }, () => ALPHABET[randomInt(ALPHABET.length)]).join("")}`;

customerRoutes.get("/stats", requireRole("customer"), async (_req, res) => {
  res.json(await customerStats(res.locals.user._id));
});

customerRoutes.get("/", requireRole("customer"), async (req, res) => {
  res.json(await listRequests({ "customer.id": res.locals.user._id }, requestListQuery.parse(req.query)));
});

customerRoutes.post("/", requireRole("customer"), async (req, res) => {
  const input = createRequestSchema.parse(req.body);
  const slotError = checkPickupSlot(input.preferredDate, input.timeSlot);
  if (slotError) throw badRequest(slotError, { preferredDate: slotError });

  const [categories, area] = await Promise.all([
    Category.find({ _id: { $in: input.items.map((i) => i.categoryId) }, isActive: true }).lean(),
    Area.findOne({ _id: input.areaId, isActive: true }).lean(),
  ]);
  if (!area) throw badRequest("We do not collect from that area at the moment.", { areaId: "Choose an active service area." });

  // Names and prices come from the database. Anything price-like in the request body is ignored.
  const items = input.items.map((item) => {
    const category = categories.find((c) => c._id.equals(item.categoryId));
    if (!category) throw badRequest("One of the selected categories is no longer available.", { items: "Review your categories." });
    return { ...item, categoryId: category._id, name: category.name, image: category.image, unitPrice: category.pricePerKg };
  });
  const estimatedFee = calculateFee(items.map((i) => ({ weight: i.estimatedWeight, unitPrice: i.unitPrice })));
  if (estimatedFee < MIN_FEE) throw badRequest(`The smallest pickup we can bill online is ৳${MIN_FEE}. Add a little more waste.`);
  if (estimatedFee > MAX_FEE) throw badRequest("This pickup is too large to book online. Split it into smaller requests.");

  const { user } = res.locals;
  const document = {
    customer: { id: user._id, name: user.name, email: user.email, phone: input.phone },
    items,
    pickup: {
      address: input.address,
      areaId: area._id,
      areaName: area.name,
      city: area.city,
      preferredDate: input.preferredDate,
      timeSlot: input.timeSlot,
      instructions: input.instructions,
    },
    estimatedFee,
    status: "REQUESTED" as const,
    paymentStatus: "UNPAID" as const,
    statusHistory: [{ status: "REQUESTED", at: new Date(), by: `${user.name} (customer)` }],
  };

  let created;
  for (let attempt = 0; !created; attempt++) {
    try {
      created = await RequestModel.create({ ...document, requestNumber: newRequestNumber() });
    } catch (error) {
      const taken = error instanceof mongoose.mongo.MongoServerError && error.code === 11000;
      if (!taken || attempt >= 4) throw error;
    }
  }

  await Promise.all([
    notifyAdmins({
      type: "NEW_REQUEST",
      title: "New collection request",
      message: `${user.name} requested a pickup in ${area.name} for ${readableDay(input.preferredDate)}.`,
      link: requestLink.admin(created._id),
    }),
    notify(user._id, {
      type: "NEW_REQUEST",
      title: "Request submitted",
      message: `${created.requestNumber} is waiting for approval.`,
      link: requestLink.customer(created._id),
    }),
  ]);
  res.status(201).json(created);
});

customerRoutes.get("/:id", requireRole("customer"), loadOwnedRequest, async (_req, res) => {
  const { request } = res.locals;
  const payments = await Payment.find({ requestId: request._id }).sort({ createdAt: -1 }).lean();
  res.json({ ...request.toObject(), payments });
});

customerRoutes.post("/:id/cancel", requireRole("customer"), loadOwnedRequest, async (req, res) => {
  const { reason } = cancelSchema.parse(req.body ?? {});
  const { request, user } = res.locals;
  if (!BEFORE_COLLECTION.includes(request.status)) {
    throw conflict("Collection has already started, so this request can no longer be cancelled.", "INVALID_STATUS");
  }
  const updated = await transition(request, BEFORE_COLLECTION, "CANCELLED", user, { set: { cancelReason: reason }, note: reason });
  const message = { type: "REQUEST_CANCELLED", title: "Request cancelled", message: `${updated.requestNumber} was cancelled by the customer.` };
  await Promise.all([
    notifyAdmins({ ...message, link: requestLink.admin(updated._id) }),
    notify(updated.operator?.id, { ...message, link: requestLink.operator(updated._id) }),
  ]);
  res.json(updated);
});
