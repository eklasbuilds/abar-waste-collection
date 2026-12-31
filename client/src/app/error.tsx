"use client";
import Link from "next/link";
import { useEffect } from "react";
import { Notice } from "@/components/site/notice";

export default function ErrorPage({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => console.error(error), [error]);
  return (
    <Notice code="500" title="Something broke on our side" text="Your data is safe. Try again, and if it keeps happening, come back in a few minutes.">
      <button type="button" className="btn btn-primary" onClick={() => retry()}>Try again</button>
      <Link href="/" className="btn btn-outline">Go to the homepage</Link>
    </Notice>
  );
}
