import { betterAuth } from "better-auth";
import { APIError, createAuthMiddleware } from "better-auth/api";
import { jwt } from "better-auth/plugins";
import { mongodbAdapter } from "@better-auth/mongo-adapter";
import { db } from "./db.js";
import { env, features } from "./env.js";
import { UserModel } from "./models/user.js";
import { passwordSchema, phoneSchema, nameSchema } from "./lib/schemas.js";
import type { Role } from "./lib/constants.js";

export const JWT_AUDIENCE = "abar-api";

export const auth = betterAuth({
  appName: "Abar",
  // The browser only ever talks to /api/auth on the client's own origin, which Next.js
  // forwards here. That keeps the session cookie first-party when the two are deployed apart.
  baseURL: env.CLIENT_URL,
  basePath: "/api/auth",
  secret: env.BETTER_AUTH_SECRET,
  trustedOrigins: [env.CLIENT_URL],
  database: mongodbAdapter(db),
  emailAndPassword: { enabled: true, minPasswordLength: 8, maxPasswordLength: 128 },
  socialProviders: features.google
    ? { google: { clientId: env.GOOGLE_CLIENT_ID!, clientSecret: env.GOOGLE_CLIENT_SECRET!, prompt: "select_account" } }
    : {},
  user: {
    additionalFields: {
      phone: { type: "string", required: false },
      address: { type: "string", required: false, input: false },
      // input: false means Better Auth rejects these if a client ever sends them.
      role: { type: "string", required: false, defaultValue: "customer", input: false },
      isActive: { type: "boolean", required: false, defaultValue: true, input: false },
      mustChangePassword: { type: "boolean", required: false, defaultValue: false, input: false },
    },
  },
  // Profiles are edited through PATCH /api/me, which validates each field.
  disabledPaths: ["/update-user"],
  hooks: {
    before: createAuthMiddleware(async (ctx) => {
      if (ctx.path !== "/sign-up/email") return;
      for (const [field, schema] of [["name", nameSchema], ["phone", phoneSchema], ["password", passwordSchema]] as const) {
        const result = schema.safeParse(ctx.body?.[field]);
        if (!result.success) throw new APIError("BAD_REQUEST", { message: result.error.issues[0]!.message });
      }
    }),
    after: createAuthMiddleware(async (ctx) => {
      if (ctx.path !== "/change-password") return;
      const userId = ctx.context.session?.user.id;
      const failed = ctx.context.returned instanceof APIError;
      if (userId && !failed) await UserModel.updateOne({ _id: userId }, { mustChangePassword: false });
    }),
  },
  databaseHooks: {
    session: {
      create: {
        before: async (session) => {
          const user = await UserModel.findById(session.userId, "isActive").lean();
          if (user?.isActive === false) {
            throw new APIError("FORBIDDEN", {
              code: "ACCOUNT_INACTIVE",
              message: "This account has been deactivated. Contact the administrator.",
            });
          }
        },
      },
    },
  },
  plugins: [
    jwt({
      jwt: {
        issuer: env.CLIENT_URL,
        audience: JWT_AUDIENCE,
        expirationTime: "15m",
        definePayload: ({ user }) => ({ email: user.email, role: user.role }),
      },
    }),
  ],
  advanced: { cookiePrefix: "abar", ipAddress: { ipAddressHeaders: ["x-forwarded-for"] } },
});

/** Creates an operator or admin login. Public sign-up can only ever create customers. */
export async function createStaffAccount(input: {
  name: string;
  email: string;
  phone?: string;
  password: string;
  role: Exclude<Role, "customer">;
  mustChangePassword?: boolean;
}) {
  const ctx = await auth.$context;
  const { password, ...profile } = input;
  const user = await ctx.internalAdapter.createUser({
    ...profile,
    email: profile.email.toLowerCase(),
    emailVerified: true,
    isActive: true,
    mustChangePassword: input.mustChangePassword ?? false,
  }, { method: "admin" });
  try {
    await ctx.internalAdapter.linkAccount({
      userId: user.id,
      providerId: "credential",
      accountId: user.id,
      password: await ctx.password.hash(password),
    });
  } catch (error) {
    await ctx.internalAdapter.deleteUser(user.id);
    throw error;
  }
  return user;
}

export async function setPassword(userId: string, password: string) {
  const ctx = await auth.$context;
  await ctx.internalAdapter.updatePassword(userId, await ctx.password.hash(password));
  await ctx.internalAdapter.deleteUserSessions(userId);
}

export async function revokeSessions(userId: string) {
  const ctx = await auth.$context;
  await ctx.internalAdapter.deleteUserSessions(userId);
}

export async function deleteAccount(userId: string) {
  const ctx = await auth.$context;
  await ctx.internalAdapter.deleteUserSessions(userId);
  await ctx.internalAdapter.deleteUser(userId);
}
