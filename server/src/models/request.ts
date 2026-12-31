import { Schema, model } from "mongoose";
import { PAYMENT_STATUSES, REQUEST_STATUSES } from "../lib/constants.js";

const recyclingSchema = new Schema(
  {
    status: { type: String, enum: ["PENDING", "PROCESSED"], default: "PENDING" },
    recyclableWeight: Number,
    nonRecyclableWeight: Number,
    centerId: { type: Schema.Types.ObjectId, ref: "RecyclingCenter" },
    centerName: String,
    notes: String,
    processedAt: Date,
  },
  { _id: false },
);

/** Name, image and price are copied from the category so later admin edits never rewrite history. */
const itemSchema = new Schema({
  categoryId: { type: Schema.Types.ObjectId, ref: "Category", required: true },
  name: { type: String, required: true },
  image: String,
  unitPrice: { type: Number, required: true },
  estimatedWeight: { type: Number, required: true },
  description: String,
  wasteImage: String,
  actualWeight: Number,
  recycling: { type: recyclingSchema, default: () => ({ status: "PENDING" }) },
});

const personFields = {
  id: { type: Schema.Types.ObjectId, ref: "User" },
  name: String,
  email: String,
  phone: String,
};

const requestSchema = new Schema(
  {
    requestNumber: { type: String, required: true, unique: true },
    customer: { type: new Schema(personFields, { _id: false }), required: true },
    operator: { type: new Schema({ ...personFields, assignedAt: Date }, { _id: false }) },
    items: { type: [itemSchema], required: true },
    pickup: {
      type: new Schema(
        {
          address: { type: String, required: true },
          areaId: { type: Schema.Types.ObjectId, ref: "Area", required: true },
          areaName: { type: String, required: true },
          city: { type: String, required: true },
          preferredDate: { type: String, required: true },
          timeSlot: { type: String, required: true },
          instructions: String,
        },
        { _id: false },
      ),
      required: true,
    },
    schedule: { type: new Schema({ date: String, timeSlot: String, confirmedAt: Date }, { _id: false }) },
    pickupRecord: { type: new Schema({ collectedAt: Date, notes: String, proofImage: String }, { _id: false }) },
    estimatedFee: { type: Number, required: true },
    finalFee: Number,
    status: { type: String, enum: REQUEST_STATUSES, default: "REQUESTED" },
    paymentStatus: { type: String, enum: PAYMENT_STATUSES, default: "UNPAID" },
    paidAt: Date,
    completedAt: Date,
    rejectionReason: String,
    cancelReason: String,
    statusHistory: [
      new Schema(
        { status: String, at: { type: Date, default: Date.now }, by: String, note: String },
        { _id: false },
      ),
    ],
  },
  { timestamps: true, versionKey: false },
);
requestSchema.index({ "customer.id": 1, createdAt: -1 });
requestSchema.index({ "operator.id": 1, status: 1 });
requestSchema.index({ status: 1, createdAt: -1 });
requestSchema.index({ "items.categoryId": 1 });
requestSchema.index({ "pickup.areaId": 1 });

export const RequestModel = model("CollectionRequest", requestSchema);
export type RequestDoc = InstanceType<typeof RequestModel>;
