import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { RegisterForm } from "@/components/auth/register-form";
import { destinationFor } from "@/lib/roles";
import { getOptionalUser } from "@/lib/server";

export const metadata: Metadata = { title: "Create an account" };

export default async function RegisterPage({ searchParams }: PageProps<"/register">) {
  const [{ next }, user] = await Promise.all([searchParams, getOptionalUser()]);
  const target = typeof next === "string" ? next : undefined;
  if (user) redirect(destinationFor(user.role, target));
  return <RegisterForm next={target} />;
}
