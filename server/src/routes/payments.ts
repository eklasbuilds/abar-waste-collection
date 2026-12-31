import { randomBytes } from "node:crypto";
import { Router, urlencoded, type Response } from "express";
import { z } from "zod";
import { env, features } from "../env.js";
import { requireAuth, requireRole } from "../middleware/auth.js";
import { Payment } from "../models/payment.js";
import { RequestModel } from "../models/request.js";
import type { UserDoc } from "../models/user.js";
import { MIN_FEE } from "../lib/constants.js";
import { ApiError, badRequest, conflict, forbidden, notFound } from "../lib/http.js";
import { pageOf } from "../lib/list.js";
import { failPayment, settlePayment } from "../lib/payments.js";
import { objectId, paymentListQuery } from "../lib/schemas.js";
import { createSession } from "../lib/sslcommerz.js";

export const paymentRoutes = Router();

/*
 * Gateway callbacks. SSLCommerz makes the customer's browser POST here, so nothing in the body is
 * proof of payment. Each handler only takes the ids and then asks the gateway what really happened.
 */
const callbackBody = z.object({ tran_id: z.string().max(40), val_id: z.string().max(100).optional(), error: z.string().max(300).optional() });
const callbacks = Router();
callbacks.use(urlencoded({ extended: false }));

const showResult = (res: Response, tranId?: string) =>
  res.redirect(303, `${env.CLIENT_URL}/dashboard/payments/result${tranId ? `?tran=${encodeURIComponent(tranId)}` : ""}`);

callbacks.post("/success", async (req, res) => {
  const body = callbackBody.safeParse(req.body);
  if (!body.success) return showResult(res);
  try {
    await settlePayment(body.data.tran_id, body.data.val_id);
  } catch (error) {
    // The result page offers a re-check, so a gateway hiccup here must not strand the customer.
    console.error("Could not settle on success callback", error instanceof Error ? error.message : error);
  }
  showResult(res, body.data.tran_id);
});

for (const kind of ["fail", "cancel"] as const) {
  callbacks.post(`/${kind}`, async (req, res) => {
    const body = callbackBody.safeParse(req.body);
    if (!body.success) return showResult(res);
    const { tran_id, error } = body.data;
    try {
      if ((await settlePayment(tran_id)) !== "PAID") {
        await failPayment(tran_id, kind === "cancel" ? "Cancelled by the customer." : error || "The payment was declined.", kind === "cancel");
      }
    } catch (err) {
      console.error(`Could not process ${kind} callback`, err instanceof Error ? err.message : err);
    }
    showResult(res, tran_id);
  });
}

callbacks.post("/ipn", async (req, res) => {
  const body = callbackBody.safeParse(req.body);
  if (!body.success) throw badRequest("Malformed notification.");
  const { tran_id, val_id } = body.data;
  res.json({ status: await settlePayment(tran_id, val_id) });
});

paymentRoutes.use("/callback", callbacks);

/* Everything below needs a signed-in customer. */
paymentRoutes.use(requireAuth, requireRole("customer"));

paymentRoutes.post("/initiate", async (req, res) => {
  const { requestId } = z.object({ requestId: objectId }).parse(req.body);
  if (!features.payments) throw new ApiError(503, "Online payment has not been set up yet.", "PAYMENTS_NOT_CONFIGURED");
  const { user } = res.locals;

  const request = await RequestModel.findById(requestId);
  if (!request) throw notFound("Request");
  if (!request.customer.id?.equals(user._id)) throw forbidden("This request does not belong to you.");
  if (request.paymentStatus === "PAID") throw conflict("This request has already been paid.", "ALREADY_PAID");
  if (request.status !== "AWAITING_PAYMENT" || !request.finalFee) throw conflict("This request is not ready for payment yet.", "INVALID_STATUS");
  if (request.finalFee < MIN_FEE) throw conflict(`Online payments start at ৳${MIN_FEE}.`);

  // An earlier attempt may have gone through without its callback reaching us. Ask before charging again.
  for (const earlier of await Payment.find({ requestId: request._id, status: "PENDING" })) {
    if ((await settlePayment(earlier.tranId)) === "PAID") throw conflict("Your earlier payment went through. Nothing more to pay.", "ALREADY_PAID");
    await failPayment(earlier.tranId, "Replaced by a new attempt.");
  }

  const tranId = `ABAR${Date.now().toString(36)}${randomBytes(6).toString("hex")}`.toUpperCase();
  await Payment.create({
    tranId,
    requestId: request._id,
    requestNumber: request.requestNumber,
    customerId: user._id,
    customerName: user.name,
    amount: request.finalFee,
  });
  try {
    const url = await createSession({
      tranId,
      amount: request.finalFee,
      requestNumber: request.requestNumber,
      customer: {
        name: user.name,
        email: user.email,
        phone: request.customer.phone ?? user.phone ?? "",
        address: request.pickup.address,
        city: request.pickup.city,
      },
    });
    await RequestModel.updateOne({ _id: request._id, status: "AWAITING_PAYMENT" }, { paymentStatus: "PENDING" });
    res.status(201).json({ url, tranId });
  } catch (error) {
    await failPayment(tranId, "The gateway could not start the payment.");
    throw error;
  }
});

paymentRoutes.get("/", async (req, res) => {
  const query = paymentListQuery.parse(req.query);
  const filter = { customerId: res.locals.user._id, ...(query.status && { status: query.status }) };
  const [items, total] = await Promise.all([
    Payment.find(filter).sort({ createdAt: query.order === "asc" ? 1 : -1, _id: -1 }).skip((query.page - 1) * query.limit).limit(query.limit).lean(),
    Payment.countDocuments(filter),
  ]);
  res.json(pageOf(items, total, query.page, query.limit));
});

const ownPayment = async (tranId: string, customerId: UserDoc["_id"]) => {
  const payment = await Payment.findOne({ tranId, customerId }).lean();
  if (!payment) throw notFound("Payment");
  return payment;
};

paymentRoutes.get("/:tranId", async (req, res) => {
  res.json(await ownPayment(req.params.tranId, res.locals.user._id));
});

/** Lets the result page re-check a pending payment with the gateway. */
paymentRoutes.post("/:tranId/verify", async (req, res) => {
  const payment = await ownPayment(req.params.tranId, res.locals.user._id);
  if (payment.status === "PENDING") await settlePayment(payment.tranId);
  res.json(await ownPayment(payment.tranId, res.locals.user._id));
});
