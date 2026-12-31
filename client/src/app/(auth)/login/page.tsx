import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { LoginForm } from "@/components/auth/login-form";
import { destinationFor } from "@/lib/roles";
import { getOptionalUser } from "@/lib/server";

export const metadata: Metadata = { title: "Log in" };

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const [{ next, error }, user] = await Promise.all([searchParams, getOptionalUser()]);
  const target = typeof next === "string" ? next : undefined;
  if (user) redirect(destinationFor(user.role, target));
  return <LoginForm next={target} errorCode={typeof error === "string" ? error : undefined} />;
}
