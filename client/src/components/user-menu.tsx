"use client";
import { useQueryClient } from "@tanstack/react-query";
import { ChevronDown, LogOut, UserRound } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { Avatar } from "@/components/ui/avatar";
import { clearToken } from "@/lib/api";
import { authClient } from "@/lib/auth-client";
import { profileFor } from "@/lib/roles";
import type { SessionUser } from "@/lib/types";

export function UserMenu({ user }: { user: SessionUser }) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const root = useRef<HTMLDivElement>(null);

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

  const logout = async () => {
    setLeaving(true);
    const { error } = await authClient.signOut();
    setLeaving(false);
    if (error) return toast.error("Could not log you out. Please try again.");
    clearToken();
    queryClient.clear();
    router.push("/");
    router.refresh();
  };

  return (
    <div ref={root} className="relative">
      <button type="button" className="btn gap-2 px-1.5 btn-ghost" aria-expanded={open} aria-haspopup="menu" aria-label={`Account menu for ${user.name}`} onClick={() => setOpen(!open)}>
        <Avatar name={user.name} image={user.image} size="size-9" />
        <span className="hidden max-w-36 truncate md:inline">{user.name}</span>
        <ChevronDown className="hidden size-4 md:block" aria-hidden />
      </button>
      {open && (
        <div role="menu" className="panel absolute right-0 z-50 mt-2 w-64 p-2 shadow-lg">
          <div className="border-b border-base-300 px-3 pt-1 pb-3">
            <p className="truncate font-bold">{user.name}</p>
            <p className="truncate text-[0.9375rem] text-soft">{user.email}</p>
          </div>
          <Link role="menuitem" href={profileFor(user.role)} onClick={() => setOpen(false)} className="mt-2 flex items-center gap-3 rounded-md px-3 py-2 font-semibold hover:bg-base-200">
            <UserRound className="size-4.5" aria-hidden /> Profile
          </Link>
          <button role="menuitem" type="button" onClick={logout} disabled={leaving} className="flex w-full cursor-pointer items-center gap-3 rounded-md px-3 py-2 font-semibold hover:bg-base-200">
            {leaving ? <span className="loading loading-spinner loading-xs" aria-hidden /> : <LogOut className="size-4.5" aria-hidden />} Log out
          </button>
        </div>
      )}
    </div>
  );
}
