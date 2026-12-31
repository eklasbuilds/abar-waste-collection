import { Router } from "express";
import { RecyclingCenter } from "../models/catalog.js";
import { RequestModel } from "../models/request.js";
import { loadOwnedRequest, requireAuth, requireRole } from "../middleware/auth.js";
import { MAX_FEE, MIN_FEE } from "../lib/constants.js";
import { checkPickupSlot, dhakaDate, readableDay } from "../lib/dates.js";
import { badRequest, conflict, notFound } from "../lib/http.js";
import { notify, notifyAdmins } from "../lib/notify.js";
import { calculateFee, sameWeight } from "../lib/numbers.js";
import { listRequests, requestLink, transition } from "../lib/requests.js";
import { collectSchema, recyclingSchema, requestListQuery, scheduleSchema } from "../lib/schemas.js";
import { operatorStats } from "../lib/stats.js";

export const operatorRoutes = Router();
operatorRoutes.use(requireAuth, requireRole("operator"));

operatorRoutes.get("/stats", async (_req, res) => {
  res.json(await operatorStats(res.locals.user._id));
});

operatorRoutes.get("/recycling-centers", async (_req, res) => {
  res.json(await RecyclingCenter.find({ isActive: true }).sort("name").lean());
});

operatorRoutes.get("/requests", async (req, res) => {
  res.json(await listRequests({ "operator.id": res.locals.user._id }, requestListQuery.parse(req.query)));
});

operatorRoutes.use("/requests/:id", loadOwnedRequest);

operatorRoutes.get("/requests/:id", (_req, res) => {
  res.json(res.locals.request);
});

/** Guards every write below: an admin may have reassigned the request after this operator opened it. */
const stillMine = (userId: unknown) => ({ "operator.id": userId });

operatorRoutes.post("/requests/:id/schedule", async (req, res) => {
  const { date, timeSlot } = scheduleSchema.parse(req.body);
  const slotError = checkPickupSlot(date, timeSlot);
  if (slotError) throw badRequest(slotError, { date: slotError });
  const { request, user } = res.locals;
  const updated = await transition(request, ["APPROVED", "SCHEDULED"], "SCHEDULED", user, {
    set: { schedule: { date, timeSlot, confirmedAt: new Date() } },
    note: `Pickup set for ${readableDay(date)}, ${timeSlot.replace("-", " to ")}`,
    where: stillMine(user._id),
  });
  await notify(updated.customer.id, {
    type: "PICKUP_SCHEDULED",
    title: request.status === "SCHEDULED" ? "Pickup rescheduled" : "Pickup scheduled",
    message: `${updated.requestNumber} will be collected on ${readableDay(date)}, ${timeSlot.replace("-", " to ")}.`,
    link: requestLink.customer(updated._id),
  });
  res.json(updated);
});

operatorRoutes.post("/requests/:id/collect", async (req, res) => {
  const input = collectSchema.parse(req.body);
  const { request, user } = res.locals;
  if (request.status !== "SCHEDULED") throw conflict("Confirm a pickup schedule before recording the collection.", "INVALID_STATUS");
  if (input.collectedDate > dhakaDate()) throw badRequest("Collection date cannot be in the future.", { collectedDate: "Choose today or earlier." });
  if (input.collectedDate < dhakaDate(request.createdAt)) {
    throw badRequest("Collection date cannot be before the request was made.", { collectedDate: "Choose a later date." });
  }

  const weights = new Map(input.items.map((i) => [i.itemId, i.actualWeight]));
  if (weights.size !== request.items.length || input.items.length !== request.items.length) {
    throw badRequest("Record an actual weight for every category in the request.");
  }
  const set: Record<string, unknown> = {};
  const priced = request.items.map((item, index) => {
    const weight = weights.get(String(item._id));
    if (weight === undefined) throw badRequest(`Record the actual weight for ${item.name}.`);
    set[`items.${index}.actualWeight`] = weight;
    return { weight, unitPrice: item.unitPrice };
  });
  const finalFee = calculateFee(priced);
  if (finalFee < MIN_FEE) throw badRequest(`These weights come to ৳${finalFee}. The payment gateway cannot bill less than ৳${MIN_FEE}, so ask an admin to cancel this request.`);
  if (finalFee > MAX_FEE) throw badRequest(`These weights come to ৳${finalFee}, which is over the ৳${MAX_FEE} limit. Check the numbers.`);

  const now = new Date();
  const collectedAt = input.collectedDate === dhakaDate() ? now : new Date(`${input.collectedDate}T12:00:00+06:00`);
  const updated = await transition(request, ["SCHEDULED"], "COLLECTED", user, {
    set: { ...set, finalFee, pickupRecord: { collectedAt, notes: input.notes, proofImage: input.proofImage } },
    note: input.notes,
    where: stillMine(user._id),
  });
  await notify(updated.customer.id, {
    type: "WASTE_COLLECTED",
    title: "Waste collected",
    message: `${updated.requestNumber} has been collected and weighed.`,
    link: requestLink.customer(updated._id),
  });
  res.json(updated);
});

/** Recalculates from the stored weights and prices. The request body is never read. */
operatorRoutes.post("/requests/:id/confirm-fee", async (_req, res) => {
  const { request, user } = res.locals;
  const finalFee = calculateFee(request.items.map((i) => ({ weight: i.actualWeight ?? 0, unitPrice: i.unitPrice })));
  const updated = await transition(request, ["COLLECTED"], "AWAITING_PAYMENT", user, {
    set: { finalFee },
    note: `Final fee ৳${finalFee.toFixed(2)}`,
    where: stillMine(user._id),
  });
  await notify(updated.customer.id, {
    type: "PAYMENT_DUE",
    title: "Your final fee is ready",
    message: `${updated.requestNumber} comes to ৳${finalFee.toFixed(2)}. Pay online to finish the collection.`,
    link: requestLink.customer(updated._id),
  });
  res.json(updated);
});

operatorRoutes.put("/requests/:id/recycling/:itemId", async (req, res) => {
  const input = recyclingSchema.parse(req.body);
  const { request, user } = res.locals;
  if (request.status !== "PAID") throw conflict("Recycling can be recorded once the customer has paid.", "INVALID_STATUS");
  const item = request.items.find((i) => String(i._id) === req.params.itemId);
  if (!item) throw notFound("Waste category");
  if (!sameWeight(input.recyclableWeight + input.nonRecyclableWeight, item.actualWeight ?? 0)) {
    const message = `Recyclable and non-recyclable weight must add up to ${item.actualWeight} kg.`;
    throw badRequest(message, { nonRecyclableWeight: message });
  }
  const center = input.centerId ? await RecyclingCenter.findOne({ _id: input.centerId, isActive: true }).lean() : null;
  if (input.centerId && !center) throw badRequest("Choose an active recycling center.", { centerId: "This center is not active." });

  const updated = await RequestModel.findOneAndUpdate(
    { _id: request._id, status: "PAID", "operator.id": user._id, "items._id": item._id },
    {
      $set: {
        "items.$.recycling": {
          status: "PROCESSED",
          recyclableWeight: input.recyclableWeight,
          nonRecyclableWeight: input.nonRecyclableWeight,
          centerId: center?._id,
          centerName: center?.name,
          notes: input.notes,
          processedAt: new Date(),
        },
      },
    },
    { returnDocument: "after", runValidators: true },
  );
  if (!updated) throw conflict("This request changed while you were editing. Reload and try again.");
  res.json(updated);
});

operatorRoutes.post("/requests/:id/complete", async (_req, res) => {
  const { request, user } = res.locals;
  const waiting = request.items.filter((i) => i.recycling?.status !== "PROCESSED").map((i) => i.name);
  if (request.status === "PAID" && waiting.length) throw conflict(`Still to process: ${waiting.join(", ")}.`, "NOT_PROCESSED");
  const updated = await transition(request, ["PAID"], "COMPLETED", user, {
    set: { completedAt: new Date() },
    where: { ...stillMine(user._id), "items.recycling.status": { $ne: "PENDING" } },
  });
  const message = { type: "RECYCLING_COMPLETED", title: "Recycling completed" };
  await Promise.all([
    notify(updated.customer.id, {
      ...message,
      message: `${updated.requestNumber} is complete. See how much of your waste was recycled.`,
      link: requestLink.customer(updated._id),
    }),
    notifyAdmins({ ...message, message: `${user.name} completed ${updated.requestNumber}.`, link: requestLink.admin(updated._id) }),
  ]);
  res.json(updated);
});
