import { Schema, model } from "mongoose";

const caseInsensitive = { locale: "en", strength: 2 } as const;

const categorySchema = new Schema(
  {
    name: { type: String, required: true, trim: true },
    description: { type: String, required: true, trim: true },
    image: { type: String, required: true },
    examples: { type: [String], default: [] },
    pricePerKg: { type: Number, required: true, min: 0.01 },
    isActive: { type: Boolean, default: true, index: true },
  },
  { timestamps: true, versionKey: false },
);
categorySchema.index({ name: 1 }, { unique: true, collation: caseInsensitive });
export const Category = model("Category", categorySchema);

const areaSchema = new Schema(
  {
    name: { type: String, required: true, trim: true },
    city: { type: String, required: true, trim: true },
    description: { type: String, required: true, trim: true },
    isActive: { type: Boolean, default: true, index: true },
  },
  { timestamps: true, versionKey: false },
);
areaSchema.index({ name: 1, city: 1 }, { unique: true, collation: caseInsensitive });
export const Area = model("Area", areaSchema);

const recyclingCenterSchema = new Schema(
  {
    name: { type: String, required: true, trim: true },
    address: { type: String, required: true, trim: true },
    description: { type: String, default: "", trim: true },
    isActive: { type: Boolean, default: true, index: true },
  },
  { timestamps: true, versionKey: false },
);
recyclingCenterSchema.index({ name: 1 }, { unique: true, collation: caseInsensitive });
export const RecyclingCenter = model("RecyclingCenter", recyclingCenterSchema);
