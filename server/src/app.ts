import cors from "cors";
import express from "express";
import helmet from "helmet";
import { toNodeHandler } from "better-auth/node";
import { auth } from "./auth.js";
import { env } from "./env.js";
import { UPLOAD_DIR, usesLocalUploads } from "./lib/images.js";
import { errorHandler, notFoundHandler } from "./middleware/errors.js";
import { accountRoutes } from "./routes/account.js";
import { adminRoutes } from "./routes/admin.js";
import { aiRoutes } from "./routes/ai.js";
import { operatorRoutes } from "./routes/operator.js";
import { paymentRoutes } from "./routes/payments.js";
import { publicRoutes } from "./routes/public.js";
import { customerRoutes } from "./routes/requests.js";

export const app = express();
app.set("trust proxy", 1);
app.use(helmet({ crossOriginResourcePolicy: { policy: "cross-origin" } }));
app.use(cors({ origin: env.CLIENT_URL, credentials: true }));

// Better Auth reads the raw body itself, so it has to come before express.json()
app.all("/api/auth/*path", toNodeHandler(auth));

app.use(express.json({ limit: "200kb" }));
if (usesLocalUploads) app.use("/uploads", express.static(UPLOAD_DIR, { index: false }));

app.get("/", (_req, res) => {
  res.json({ name: "Abar API", health: "/api/health" });
});
app.use("/api", publicRoutes);
app.use("/api/ai", aiRoutes);
app.use("/api/payments", paymentRoutes);
app.use("/api/requests", customerRoutes);
app.use("/api/operator", operatorRoutes);
app.use("/api/admin", adminRoutes);
app.use("/api", accountRoutes);

app.use(notFoundHandler);
app.use(errorHandler);
