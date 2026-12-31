"use client";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Bell } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { api, errorMessage } from "@/lib/api";
import { dateTime } from "@/lib/format";
import type { Notification } from "@/lib/types";

export function Notifications() {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const queryClient = useQueryClient();
  const { data, error, isPending } = useQuery({
    queryKey: ["notifications"],
    queryFn: () => api<{ items: Notification[]; unread: number }>("/notifications"),
    refetchInterval: 45_000,
  });
  const refresh = () => queryClient.invalidateQueries({ queryKey: ["notifications"] });
  const readOne = useMutation({ mutationFn: (id: string) => api(`/notifications/${id}/read`, { method: "PATCH" }), onSuccess: refresh });
  const readAll = useMutation({ mutationFn: () => api("/notifications/read-all", { method: "PATCH" }), onSuccess: refresh });

  useEffect(() => {
    if (!open) return;
    const close = (e: Event) => {
      if (e instanceof KeyboardEvent ? e.key === "Escape" : !root.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", close);
    document.addEventListener("keydown", close);
    return () => {
      document.removeEventListener("pointerdown", close);
      document.removeEventListener("keydown", close);
    };
  }, [open]);

  const unread = data?.unread ?? 0;
  return (
    <div ref={root} className="sm:relative">
      <button type="button" className="btn relative btn-square btn-ghost" aria-expanded={open} aria-label={unread ? `Notifications, ${unread} unread` : "Notifications"} onClick={() => setOpen(!open)}>
        <Bell className="size-5.5" />
        {unread > 0 && <span className="absolute top-0.5 right-0.5 grid h-5 min-w-5 place-items-center rounded-full bg-error px-1 text-xs font-bold text-white" aria-hidden>{unread > 9 ? "9+" : unread}</span>}
      </button>
      {open && (
        <section aria-label="Notifications" className="panel absolute right-3 left-3 z-50 mt-2 overflow-hidden shadow-xl sm:right-0 sm:left-auto sm:w-96">
          <div className="flex items-center justify-between border-b border-base-300 px-4 py-3">
            <h2 className="text-lg">Notifications</h2>
            {unread > 0 && <button type="button" className="btn btn-ghost btn-sm" disabled={readAll.isPending} onClick={() => readAll.mutate()}>Mark all as read</button>}
          </div>
          <div className="max-h-[min(26rem,70dvh)] overflow-y-auto">
            {isPending && <p className="p-5 text-soft">Loading…</p>}
            {error && <p className="p-5 text-error">{errorMessage(error)}</p>}
            {data?.items.length === 0 && <p className="p-5 text-soft">Nothing yet. Updates about your requests will appear here.</p>}
            {data?.items.map((n) => (
              <Link key={n._id} href={n.link ?? "#"} onClick={() => { setOpen(false); if (!n.read) readOne.mutate(n._id); }} className={`block border-b border-base-300 px-4 py-3 last:border-0 hover:bg-base-200 ${n.read ? "" : "bg-hivis-soft"}`}>
                <p className="font-bold">{n.title}{!n.read && <span className="sr-only"> (unread)</span>}</p>
                <p className="text-[0.9375rem] leading-snug">{n.message}</p>
                <p className="mt-1 text-sm text-soft">{dateTime(n.createdAt)}</p>
              </Link>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
