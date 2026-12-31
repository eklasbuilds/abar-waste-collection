import type { RequestHandler } from "express";
import { createLocalJWKSet, errors, jwtVerify, type JSONWebKeySet } from "jose";
import { auth, JWT_AUDIENCE } from "../auth.js";
import { env } from "../env.js";
import { ApiError, forbidden, notFound } from "../lib/http.js";
import type { Role } from "../lib/constants.js";
import { UserModel, type UserDoc } from "../models/user.js";
import { RequestModel, type RequestDoc } from "../models/request.js";
import { objectId } from "../lib/schemas.js";

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Locals {
      user: UserDoc;
      request: RequestDoc;
    }
  }
}

let keySet: ReturnType<typeof createLocalJWKSet> | undefined;
async function loadKeys() {
  keySet = createLocalJWKSet((await auth.api.getJwks()) as JSONWebKeySet);
  return keySet;
}

async function verify(token: string) {
  const options = { issuer: env.CLIENT_URL, audience: JWT_AUDIENCE, algorithms: ["EdDSA"] };
  try {
    return await jwtVerify(token, keySet ?? (await loadKeys()), options);
  } catch (error) {
    // The signing key may have rotated since it was cached. Refresh once before giving up.
    if (error instanceof errors.JWKSNoMatchingKey) return jwtVerify(token, await loadKeys(), options);
    throw error;
  }
}

/** Verifies the bearer token, then loads the user so a deactivated or re-roled account loses access at once. */
export const requireAuth: RequestHandler = async (req, res, next) => {
  const [scheme, token] = (req.headers.authorization ?? "").split(" ");
  if (scheme !== "Bearer" || !token) throw new ApiError(401, "Please log in to continue.", "UNAUTHENTICATED");

  let subject: string | undefined;
  try {
    subject = (await verify(token)).payload.sub;
  } catch (error) {
    if (error instanceof errors.JOSEError) {
      const expired = error instanceof errors.JWTExpired;
      throw new ApiError(401, expired ? "Your session token has expired." : "Invalid session token.", expired ? "TOKEN_EXPIRED" : "INVALID_TOKEN");
    }
    throw error;
  }

  const user = subject && objectId.safeParse(subject).success ? await UserModel.findById(subject) : null;
  if (!user) throw new ApiError(401, "This account no longer exists.", "UNAUTHENTICATED");
  if (user.isActive === false) throw new ApiError(403, "This account has been deactivated.", "ACCOUNT_INACTIVE");
  res.locals.user = user;
  next();
};

export const requireRole =
  (...roles: Role[]): RequestHandler =>
  (_req, res, next) => {
    if (!roles.includes(res.locals.user.role)) throw forbidden("Your account type cannot do this.");
    next();
  };

/** Loads :id and checks it belongs to the caller. Customers see their own requests, operators the ones assigned to them. */
export const loadOwnedRequest: RequestHandler<{ id: string }> = async (req, res, next) => {
  if (!objectId.safeParse(req.params.id).success) throw notFound("Request");
  const request = await RequestModel.findById(req.params.id);
  if (!request) throw notFound("Request");
  const { user } = res.locals;
  const owns =
    user.role === "admin" ||
    (user.role === "customer" && request.customer.id?.equals(user._id)) ||
    (user.role === "operator" && request.operator?.id?.equals(user._id));
  if (!owns) throw forbidden("This request does not belong to you.");
  res.locals.request = request;
  next();
};
