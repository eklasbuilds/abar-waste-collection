import { Schema, model } from "mongoose";
import { ROLES } from "../lib/constants.js";

/**
 * Better Auth owns this collection and writes to it through its MongoDB adapter.
 * The Mongoose model lets the rest of the API query the same documents, and adds
 * the unique email index that the adapter does not create.
 */
const userSchema = new Schema(
  {
    name: { type: String, required: true },
    email: { type: String, required: true, unique: true },
    emailVerified: Boolean,
    image: String,
    phone: String,
    address: String,
    role: { type: String, enum: ROLES, required: true, default: "customer", index: true },
    isActive: { type: Boolean, default: true },
    mustChangePassword: { type: Boolean, default: false },
  },
  { collection: "user", timestamps: true, versionKey: false },
);

export const UserModel = model("User", userSchema);
export type UserDoc = InstanceType<typeof UserModel>;
