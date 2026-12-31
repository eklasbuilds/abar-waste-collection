import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { homeFor } from "./roles";
import type { Role, SessionUser } from "./types";

const API_URL = (process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000").replace(/\/$/, "");

/** The signed-in user, checked against the database on every request. */
export const getSessionUser = cache(async (): Promise<SessionUser | null> => {
  const cookie = (await cookies()).toString();
  if (!cookie.includes("session_token")) return null;
  const response = await fetch(`${API_URL}/api/auth/get-session`, { headers: { cookie }, cache: "no-store" });
  if (!response.ok) throw new Error(`Session check failed with ${response.status}`);
  const data = (await response.json()) as { user: SessionUser } | null;
  return data?.user ?? null;
});

/** Public pages still work when the session cannot be checked. */
export const getOptionalUser = () => getSessionUser().catch(() => null);

/** Gate for dashboard layouts. Express checks the role again on every API call. */
export async function requireRole(role: Role): Promise<SessionUser> {
  const user = await getSessionUser();
  if (!user) redirect(`/login?next=${encodeURIComponent(homeFor(role))}`);
  if (user.role !== role) redirect("/access-denied");
  return user;
}

/** Public catalog data. Returns null when the API is down so the page can say so instead of crashing. */
export async function getPublic<T>(path: string): Promise<T | null> {
  try {
    const response = await fetch(`${API_URL}/api${path}`, { cache: "no-store" });
    return response.ok ? ((await response.json()) as T) : null;
  } catch {
    return null;
  }
}
