"use client";
import "./globals.css";
import { Notice } from "@/components/site/notice";

export default function GlobalError({ retry }: { error: unknown; retry: () => void }) {
  return (
    <html lang="en" data-theme="abar">
      <body className="flex min-h-dvh flex-col">
        <title>Something broke | Abar</title>
        <Notice code="500" title="Something broke on our side" text="Try again, and if it keeps happening, come back in a few minutes.">
          <button type="button" className="btn btn-primary" onClick={() => retry()}>Try again</button>
        </Notice>
      </body>
    </html>
  );
}
