import { z } from "zod";
import { env } from "../env.js";
import { PAYMENT_STATUSES, REQUEST_STATUSES, TIME_SLOTS } from "./constants.js";

export const nameSchema = z.string("Full name is required.").trim().min(2, "Enter a full name.").max(80, "Name is too long.");
export const phoneSchema = z
  .string("Phone number is required.")
  .trim()
  .regex(/^(\+?88)?01[3-9]\d{8}$/, "Enter a valid Bangladeshi mobile number, like 01712345678.");
export const passwordSchema = z
  .string("Password is required.")
  .min(8, "Password must be at least 8 characters.")
  .max(128, "Password is too long.")
  .regex(/[a-z]/, "Password needs a lowercase letter.")
  .regex(/[A-Z]/, "Password needs an uppercase letter.")
  .regex(/\d/, "Password needs a number.");

export const objectId = z.string().regex(/^[a-f\d]{24}$/i, "Invalid id.");
export const idParams = z.object({ id: objectId });

const twoDecimals = (n: number) => Math.abs(n * 100 - Math.round(n * 100)) < 1e-6;
export const positiveWeight = z
  .number("Enter a weight.")
  .min(0.1, "Weight must be at least 0.1 kg.")
  .max(5000, "Weight cannot exceed 5,000 kg.")
  .refine(twoDecimals, "Use at most 2 decimals.");
const weightOrZero = z.number("Enter a weight.").min(0, "Weight cannot be negative.").max(5000).refine(twoDecimals, "Use at most 2 decimals.");
const price = z
  .number("Enter a price.")
  .min(0.01, "Price must be more than 0.")
  .max(10_000, "Price cannot exceed 10,000 per kg.")
  .refine(twoDecimals, "Use at most 2 decimals.");

/** Only accept images this platform hosts, so a request can never embed an arbitrary remote URL. */
const hostedImage = z.string().max(500).refine(
  (url) =>
    (env.CLOUDINARY_CLOUD_NAME && url.startsWith(`https://res.cloudinary.com/${env.CLOUDINARY_CLOUD_NAME}/`)) ||
    url.startsWith(`${env.SERVER_URL}/uploads/`),
  "Upload the image through the platform.",
);
/** The starter categories use illustrations that ship with the client. */
const categoryImage = z.union([hostedImage, z.string().regex(/^\/categories\/[a-z-]+\.svg$/)], "Upload a category image.");

export const isoDate = z
  .string("Choose a date.")
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Choose a valid date.")
  .refine((d) => !Number.isNaN(Date.parse(d)) && new Date(d).toISOString().startsWith(d), "Choose a valid date.");
const timeSlot = z.enum(TIME_SLOTS, "Choose a time slot.");
const text = (max: number) => z.string().trim().max(max, `Keep this under ${max} characters.`);

export const profileSchema = z.object({
  name: nameSchema,
  phone: phoneSchema,
  address: text(200).optional(),
  image: hostedImage.nullish(),
});

export const createRequestSchema = z.object({
  items: z
    .array(
      z.object({
        categoryId: objectId,
        estimatedWeight: positiveWeight,
        description: text(300).optional(),
        wasteImage: hostedImage.optional(),
      }),
    )
    .min(1, "Select at least one waste category.")
    .max(20)
    .refine((items) => new Set(items.map((i) => i.categoryId)).size === items.length, "Each category can only be added once."),
  phone: phoneSchema,
  address: text(200).min(8, "Enter the full pickup address."),
  areaId: objectId,
  preferredDate: isoDate,
  timeSlot,
  instructions: text(500).optional(),
});

export const cancelSchema = z.object({ reason: text(300).optional() });
export const rejectSchema = z.object({ reason: text(300).min(5, "Explain why the request is being rejected.") });
export const assignSchema = z.object({ operatorId: objectId });
export const scheduleSchema = z.object({ date: isoDate, timeSlot });
export const collectSchema = z.object({
  items: z.array(z.object({ itemId: objectId, actualWeight: positiveWeight })).min(1),
  collectedDate: isoDate,
  notes: text(500).optional(),
  proofImage: hostedImage.optional(),
});
export const recyclingSchema = z.object({
  recyclableWeight: weightOrZero,
  nonRecyclableWeight: weightOrZero,
  centerId: objectId.nullish(),
  notes: text(500).optional(),
});

export const categorySchema = z.object({
  name: text(60).min(2, "Enter a category name."),
  description: text(500).min(10, "Describe the category in at least 10 characters."),
  image: categoryImage,
  examples: z.array(text(60).min(1)).max(20).default([]),
  pricePerKg: price,
  isActive: z.boolean().default(true),
});
export const areaSchema = z.object({
  name: text(60).min(2, "Enter an area name."),
  city: text(60).min(2, "Enter a city or district."),
  description: text(300).min(5, "Add a short description."),
  isActive: z.boolean().default(true),
});
export const centerSchema = z.object({
  name: text(80).min(2, "Enter a center name."),
  address: text(200).min(5, "Enter an address."),
  description: text(300).default(""),
  isActive: z.boolean().default(true),
});
export const operatorSchema = z.object({
  name: nameSchema,
  email: z.email("Enter a valid email address.").max(120).transform((e) => e.toLowerCase()),
  phone: phoneSchema,
  password: passwordSchema,
});
export const operatorUpdateSchema = z.object({
  name: nameSchema.optional(),
  phone: phoneSchema.optional(),
  isActive: z.boolean().optional(),
  password: passwordSchema.optional(),
});

const pageQuery = {
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(10),
  order: z.enum(["asc", "desc"]).default("desc"),
};
const emptyToUndefined = <T extends z.ZodType>(schema: T) =>
  z.preprocess((v) => (v === "" ? undefined : v), schema.optional());

export const requestListQuery = z.object({
  ...pageQuery,
  q: emptyToUndefined(z.string().trim().max(80)),
  status: emptyToUndefined(z.enum(REQUEST_STATUSES)),
  paymentStatus: emptyToUndefined(z.enum(PAYMENT_STATUSES)),
  areaId: emptyToUndefined(objectId),
  categoryId: emptyToUndefined(objectId),
  operatorId: emptyToUndefined(objectId),
  from: emptyToUndefined(isoDate),
  to: emptyToUndefined(isoDate),
  sort: z.enum(["createdAt", "preferredDate", "estimatedFee", "finalFee"]).default("createdAt"),
});
export const catalogListQuery = z.object({
  ...pageQuery,
  q: emptyToUndefined(z.string().trim().max(80)),
  active: emptyToUndefined(z.enum(["true", "false"])),
  sort: z.enum(["createdAt", "name", "pricePerKg"]).default("createdAt"),
});
export const paymentListQuery = z.object({ ...pageQuery, status: emptyToUndefined(z.enum(["PENDING", "PAID", "FAILED"])) });

export const chatSchema = z.object({
  messages: z
    .array(z.object({ role: z.enum(["user", "assistant"]), content: z.string().trim().min(1).max(4000) }))
    .min(1)
    .max(30)
    .refine((m) => m.at(-1)?.role === "user", "The last message must be from the user.")
    .refine((m) => (m.at(-1)?.content.length ?? 0) <= 1000, "Keep your message under 1,000 characters."),
});
