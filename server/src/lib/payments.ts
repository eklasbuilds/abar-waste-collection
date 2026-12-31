import mongoose from "mongoose";
import { Payment } from "../models/payment.js";
import { RequestModel } from "../models/request.js";
import { UserModel } from "../models/user.js";
import { CURRENCY } from "./constants.js";
import { notFound } from "./http.js";
import { notify, notifyAdmins } from "./notify.js";
import { requestLink, transition } from "./requests.js";
import { findPayment, isPaid, validatePayment } from "./sslcommerz.js";

type Outcome = "PAID" | "PENDING" | "FAILED";

/**
 * The only code path that can mark anything as paid. It never trusts what the browser or the callback
 * body claims: the amount, currency and transaction id all come from the gateway's own API.
 * Safe to call any number of times for the same transaction.
 */
export async function settlePayment(tranId: string, valId?: string): Promise<Outcome> {
  const payment = await Payment.findOne({ tranId });
  if (!payment) throw notFound("Payment");
  if (payment.status === "PAID") {
    await markRequestPaid(payment.requestId);
    return "PAID";
  }

  const result = valId ? await validatePayment(valId) : await findPayment(tranId);
  if (!result || !isPaid(result)) return payment.status as Outcome;

  const matches =
    result.tranId === tranId && result.currency === CURRENCY && Math.abs(result.amount - payment.amount) < 0.01 && Boolean(result.valId);
  if (!matches) {
    console.error("Gateway details do not match payment", tranId, { amount: result.amount, currency: result.currency, tranId: result.tranId });
    await failPayment(tranId, "Gateway details did not match this payment.");
    return "FAILED";
  }

  const details = { valId: result.valId, bankTranId: result.bankTranId, method: result.method, riskLevel: result.riskLevel };
  try {
    await Payment.updateOne(
      { tranId, status: { $ne: "PAID" } },
      { $set: { ...details, status: "PAID", paidAt: new Date() }, $unset: { failureReason: 1 } },
    );
  } catch (error) {
    if (!(error instanceof mongoose.mongo.MongoServerError) || error.code !== 11000) throw error;
    // Another transaction already paid for this request, e.g. an old gateway tab was completed too.
    const { bankTranId, method, riskLevel } = details;
    const flagged = await Payment.updateOne(
      { tranId, needsRefund: false },
      { $set: { bankTranId, method, riskLevel, status: "FAILED", needsRefund: true, failureReason: "Duplicate payment. A refund is due." } },
    );
    if (flagged.modifiedCount) {
      await notifyAdmins({
        type: "DUPLICATE_PAYMENT",
        title: "Refund needed",
        message: `${payment.requestNumber} was paid twice. Refund transaction ${tranId} from the gateway panel.`,
        link: requestLink.admin(payment.requestId),
      });
    }
    return "FAILED";
  }

  await markRequestPaid(payment.requestId);
  return "PAID";
}

/** Runs again on every settle call, so a crash between saving the payment and the request heals itself. */
async function markRequestPaid(requestId: mongoose.Types.ObjectId) {
  const request = await RequestModel.findById(requestId);
  if (!request || request.status !== "AWAITING_PAYMENT") return;
  const customer = await UserModel.findById(request.customer.id, "name role");
  let paid;
  try {
    paid = await transition(request, ["AWAITING_PAYMENT"], "PAID", customer ?? { name: "Customer", role: "customer" }, {
      set: { paymentStatus: "PAID", paidAt: new Date() },
      note: "Payment verified with SSLCommerz",
    });
  } catch {
    return; // a parallel callback finished first and has already sent the notifications
  }
  const amount = `৳${paid.finalFee?.toFixed(2)}`;
  await Promise.all([
    notify(paid.customer.id, {
      type: "PAYMENT_COMPLETED",
      title: "Payment received",
      message: `We received ${amount} for ${paid.requestNumber}. Sorting and recycling come next.`,
      link: requestLink.customer(paid._id),
    }),
    notify(paid.operator?.id, {
      type: "PAYMENT_COMPLETED",
      title: "Ready for sorting",
      message: `${paid.requestNumber} has been paid. Record how the waste was processed.`,
      link: `/operator/recycling?request=${paid._id}`,
    }),
  ]);
}

/** Closes a pending attempt. A cancelled attempt returns the request to UNPAID, a failed one shows FAILED. */
export async function failPayment(tranId: string, reason: string, cancelled = false) {
  const payment = await Payment.findOneAndUpdate(
    { tranId, status: "PENDING" },
    { $set: { status: "FAILED", failureReason: reason } },
  );
  if (!payment) return;
  const otherAttempt = await Payment.exists({ requestId: payment.requestId, status: "PENDING" });
  if (otherAttempt) return;
  await RequestModel.updateOne(
    { _id: payment.requestId, status: "AWAITING_PAYMENT", paymentStatus: { $ne: "PAID" } },
    { paymentStatus: cancelled ? "UNPAID" : "FAILED" },
  );
}
