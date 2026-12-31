import { z } from "zod";
import { TIME_SLOTS } from "./types";

/* Mirrors the rules in server/src/lib/schemas.ts, which has the final say. */
const text = (max: number) => z.string().trim().max(max, `Keep this under ${max} characters.`);
const twoDecimals = (n: number) => Math.abs(n * 100 - Math.round(n * 100)) < 1e-6;

export const name = z.string().trim().min(2, "Enter a full name.").max(80, "Name is too long.");
export const email = z.email("Enter a valid email address.");
export const phone = z.string().trim().regex(/^(\+?88)?01[3-9]\d{8}$/, "Enter a valid mobile number, like 01712345678.");
export const password = z
  .string()
  .min(8, "Use at least 8 characters.")
  .max(128, "Password is too long.")
  .regex(/[a-z]/, "Add a lowercase letter.")
  .regex(/[A-Z]/, "Add an uppercase letter.")
  .regex(/\d/, "Add a number.");
export const weight = z
  .number("Enter a weight.")
  .min(0.1, "At least 0.1 kg.")
  .max(5000, "At most 5,000 kg.")
  .refine(twoDecimals, "Use at most 2 decimals.");
const weightOrZero = z.number("Enter a weight.").min(0, "Cannot be negative.").max(5000).refine(twoDecimals, "Use at most 2 decimals.");
const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Choose a date.");
const timeSlot = z.enum(TIME_SLOTS, "Choose a time slot.");

export const loginSchema = z.object({ email, password: z.string().min(1, "Enter your password.") });
export const registerSchema = z
  .object({ name, email, phone, password, confirm: z.string() })
  .refine((v) => v.password === v.confirm, { path: ["confirm"], message: "Passwords do not match." });
export const changePasswordSchema = z
  .object({ current: z.string().min(1, "Enter your current password."), password, confirm: z.string() })
  .refine((v) => v.password === v.confirm, { path: ["confirm"], message: "Passwords do not match." });
export const profileSchema = z.object({ name, phone, address: text(200) });

export const pickupSchema = z.object({
  items: z
    .array(z.object({ categoryId: z.string(), estimatedWeight: weight, description: text(300), wasteImage: z.string() }))
    .min(1, "Select at least one waste category."),
  phone,
  address: text(200).min(8, "Enter the full pickup address."),
  areaId: z.string().min(1, "Choose an area."),
  preferredDate: isoDate,
  timeSlot,
  instructions: text(500),
});
export type PickupForm = z.infer<typeof pickupSchema>;

export const categorySchema = z.object({
  name: text(60).min(2, "Enter a category name."),
  description: text(500).min(10, "Use at least 10 characters."),
  image: z.string().min(1, "Upload a category image."),
  examples: z.string(),
  pricePerKg: z.number("Enter a price.").min(0.01, "Price must be more than 0.").max(10_000, "At most 10,000 per kg.").refine(twoDecimals, "Use at most 2 decimals."),
  isActive: z.boolean(),
});
export const areaSchema = z.object({
  name: text(60).min(2, "Enter an area name."),
  city: text(60).min(2, "Enter a city or district."),
  description: text(300).min(5, "Add a short description."),
  isActive: z.boolean(),
});
export const centerSchema = z.object({
  name: text(80).min(2, "Enter a center name."),
  address: text(200).min(5, "Enter an address."),
  description: text(300),
  isActive: z.boolean(),
});
export const operatorSchema = z.object({ name, email, phone, password });
export const operatorEditSchema = z.object({ name, phone, password: password.or(z.literal("")) });

export const scheduleSchema = z.object({ date: isoDate, timeSlot });
export const collectSchema = z.object({
  weights: z.array(z.object({ value: weight })),
  collectedDate: isoDate,
  notes: text(500),
  proofImage: z.string(),
});
export const recyclingSchema = z.object({ recyclableWeight: weightOrZero, nonRecyclableWeight: weightOrZero, centerId: z.string(), notes: text(500) });
