import { Schema, model } from "mongoose";
import { CURRENCY } from "../lib/constants.js";

const paymentSchema = new Schema(
  {
    tranId: { type: String, required: true, unique: true },
    requestId: { type: Schema.Types.ObjectId, ref: "CollectionRequest", required: true },
    requestNumber: { type: String, required: true },
    customerId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    customerName: String,
    amount: { type: Number, required: true },
    currency: { type: String, default: CURRENCY },
    status: { type: String, enum: ["PENDING", "PAID", "FAILED"], default: "PENDING" },
    method: String,
    gateway: { type: String, default: "SSLCommerz" },
    valId: String,
    bankTranId: String,
    riskLevel: String,
    failureReason: String,
    /** Set when the gateway took money for a request another transaction had already paid. */
    needsRefund: { type: Boolean, default: false },
    paidAt: Date,
  },
  { timestamps: true, versionKey: false },
);
paymentSchema.index({ customerId: 1, createdAt: -1 });
// The database itself refuses a second successful payment for a request, whatever the code above it does.
paymentSchema.index(
  { requestId: 1 },
  { unique: true, partialFilterExpression: { status: "PAID" }, name: "one_paid_payment_per_request" },
);
// A gateway validation id can only ever settle one payment.
paymentSchema.index({ valId: 1 }, { unique: true, partialFilterExpression: { valId: { $type: "string" } } });

export const Payment = model("Payment", paymentSchema);
