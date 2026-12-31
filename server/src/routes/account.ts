import { Router } from "express";
import multer from "multer";
import { rateLimit } from "express-rate-limit";
import { z } from "zod";
import { Notification } from "../models/notification.js";
import { UserModel } from "../models/user.js";
import { requireAuth } from "../middleware/auth.js";
import { badRequest, forbidden, notFound } from "../lib/http.js";
import { storeImage } from "../lib/images.js";
import { idParams, profileSchema } from "../lib/schemas.js";
import type { Role } from "../lib/constants.js";

export const accountRoutes = Router();
accountRoutes.use(["/me", "/notifications", "/uploads"], requireAuth);

const PROFILE_FIELDS = "name email phone address image role isActive mustChangePassword createdAt";

accountRoutes.get("/me", async (_req, res) => {
  res.json(await UserModel.findById(res.locals.user._id, PROFILE_FIELDS).lean());
});

accountRoutes.patch("/me", async (req, res) => {
  // The schema drops anything that is not an editable field, so role and status cannot be set here.
  const { image, ...fields } = profileSchema.parse(req.body);
  const update = { $set: { ...fields, ...(image ? { image } : {}) }, ...(image === null ? { $unset: { image: 1 } } : {}) };
  res.json(await UserModel.findByIdAndUpdate(res.locals.user._id, update, { returnDocument: "after" }).select(PROFILE_FIELDS).lean());
});

accountRoutes.get("/notifications", async (_req, res) => {
  const userId = res.locals.user._id;
  const [items, unread] = await Promise.all([
    Notification.find({ userId }).sort({ createdAt: -1, _id: -1 }).limit(30).lean(),
    Notification.countDocuments({ userId, read: false }),
  ]);
  res.json({ items, unread });
});

accountRoutes.patch("/notifications/read-all", async (_req, res) => {
  await Notification.updateMany({ userId: res.locals.user._id, read: false }, { read: true });
  res.json({ ok: true });
});

accountRoutes.patch("/notifications/:id/read", async (req, res) => {
  const { id } = idParams.parse(req.params);
  const updated = await Notification.updateOne({ _id: id, userId: res.locals.user._id }, { read: true });
  if (!updated.matchedCount) throw notFound("Notification");
  res.json({ ok: true });
});

const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 4 * 1024 * 1024, files: 1 } });
const uploadKinds: Record<string, Role[]> = {
  categories: ["admin"],
  profiles: ["customer", "operator", "admin"],
  waste: ["customer"],
  proofs: ["operator"],
};
const uploadLimit = rateLimit({ windowMs: 10 * 60_000, limit: 40, keyGenerator: (_req, res) => String(res.locals.user._id) });

accountRoutes.post("/uploads/:kind", uploadLimit, upload.single("image"), async (req, res) => {
  const { kind } = z.object({ kind: z.string() }).parse(req.params);
  const roles = uploadKinds[kind];
  if (!roles) throw notFound("Upload type");
  if (!roles.includes(res.locals.user.role)) throw forbidden("Your account type cannot upload this image.");
  if (!req.file) throw badRequest("Choose an image to upload.");
  res.status(201).json({ url: await storeImage(req.file.buffer, kind) });
});
