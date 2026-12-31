import type { Role } from "./types";

const HOME: Record<Role, string> = { customer: "/dashboard", operator: "/operator/dashboard", admin: "/admin/dashboard" };
export const homeFor = (role: Role) => HOME[role] ?? "/dashboard";
export const profileFor = (role: Role) => (role === "customer" ? "/dashboard/profile" : `/${role}/profile`);

/** Where to go after login. Only same-site paths inside the user's own area are followed. */
export function destinationFor(role: Role, next?: string | null) {
  const area = role === "customer" ? "/dashboard" : `/${role}`;
  return next && (next === area || next.startsWith(`${area}/`)) && !next.includes("..") ? next : homeFor(role);
}
