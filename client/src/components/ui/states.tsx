"use client";
import { CloudOff } from "lucide-react";
import type { ReactNode } from "react";
import { errorMessage } from "@/lib/api";

export function ErrorState({ error, onRetry }: { error: unknown; onRetry?: () => void }) {
  return (
    <div className="panel flex flex-col items-start gap-3 p-6" role="alert">
      <CloudOff className="size-7 text-error" aria-hidden />
      <p className="font-semibold">{errorMessage(error)}</p>
      {onRetry && (
        <button type="button" className="btn btn-outline btn-sm" onClick={onRetry}>
          Try again
        </button>
      )}
    </div>
  );
}
export function EmptyState({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-3 px-6 py-14 text-center">
      <p className="text-lg font-bold">{title}</p>
      {children && <div className="flex max-w-md flex-col items-center gap-4 text-soft">{children}</div>}
    </div>
  );
}
export const Skeleton = ({ className }: { className: string }) => <div className={`skeleton rounded-box ${className}`} aria-hidden />;

export function PageSkeleton() {
  return (
    <div role="status" aria-label="Loading" className="flex flex-col gap-6">
      <Skeleton className="h-10 w-64" />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {Array.from({ length: 6 }, (_, i) => (
          <Skeleton key={i} className="h-28" />
        ))}
      </div>
      <Skeleton className="h-72" />
    </div>
  );
}
