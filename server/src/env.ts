import { z } from "zod";

const optional = z.string().trim().optional().transform((v) => v || undefined);

const schema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  PORT: z.coerce.number().default(4000),
  MONGODB_URI: z.string().min(1, "MONGODB_URI is required"),
  CLIENT_URL: z.url().transform((u) => u.replace(/\/$/, "")),
  SERVER_URL: z.url().transform((u) => u.replace(/\/$/, "")),
  BETTER_AUTH_SECRET: z.string().min(32, "BETTER_AUTH_SECRET must be at least 32 characters"),
  GOOGLE_CLIENT_ID: optional,
  GOOGLE_CLIENT_SECRET: optional,
  SSLCZ_STORE_ID: optional,
  SSLCZ_STORE_PASSWORD: optional,
  SSLCZ_IS_LIVE: z.string().optional().transform((v) => v === "true"),
  // Only overridden by the automated tests, which run against a stand-in gateway.
  SSLCZ_BASE_URL: optional,
  GEMINI_API_KEY: optional,
  GEMINI_MODEL: z.string().default("gemini-3.5-flash-lite"),
  GEMINI_BASE_URL: z.string().default("https://generativelanguage.googleapis.com"),
  CLOUDINARY_CLOUD_NAME: optional,
  CLOUDINARY_API_KEY: optional,
  CLOUDINARY_API_SECRET: optional,
});

const parsed = schema.safeParse(process.env);
if (!parsed.success) {
  console.error("Invalid server configuration:");
  for (const issue of parsed.error.issues) console.error(`  ${issue.path.join(".")}: ${issue.message}`);
  process.exit(1);
}

export const env = parsed.data;

export const features = {
  google: Boolean(env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET),
  payments: Boolean(env.SSLCZ_STORE_ID && env.SSLCZ_STORE_PASSWORD),
  ai: Boolean(env.GEMINI_API_KEY),
  cloudinary: Boolean(env.CLOUDINARY_CLOUD_NAME && env.CLOUDINARY_API_KEY && env.CLOUDINARY_API_SECRET),
};
