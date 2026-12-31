import type { Metadata } from "next";
import Link from "next/link";
import { Notice } from "@/components/site/notice";
import { homeFor } from "@/lib/roles";
import { getOptionalUser } from "@/lib/server";

export const metadata: Metadata = { title: "Access denied" };

export default async function AccessDeniedPage() {
  const user = await getOptionalUser();
  return (
    <Notice code="403" title="That page is not for your account" text={user ? `You are logged in as ${user.name} (${user.role}). This area belongs to a different type of account.` : "Log in with an account that has access."}>
      <Link href={user ? homeFor(user.role) : "/login"} className="btn btn-primary">{user ? "Go to my dashboard" : "Log in"}</Link>
      <Link href="/" className="btn btn-outline">Go to the homepage</Link>
    </Notice>
  );
}
