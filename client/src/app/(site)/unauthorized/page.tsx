import type { Metadata } from "next";
import Link from "next/link";
import { Notice } from "@/components/site/notice";

export const metadata: Metadata = { title: "Please log in" };

export default async function UnauthorizedPage({ searchParams }: PageProps<"/unauthorized">) {
  const { next } = await searchParams;
  return (
    <Notice code="401" title="Please log in again" text="Your session has ended, so we cannot show that page until you log back in.">
      <Link href={typeof next === "string" ? `/login?next=${encodeURIComponent(next)}` : "/login"} className="btn btn-primary">Log in</Link>
      <Link href="/" className="btn btn-outline">Go to the homepage</Link>
    </Notice>
  );
}
