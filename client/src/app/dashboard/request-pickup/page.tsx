"use client";
import { useQuery } from "@tanstack/react-query";
import { useSearchParams } from "next/navigation";
import { PageHeader } from "@/components/dashboard/page-header";
import { PickupWizard } from "@/components/dashboard/pickup-wizard";
import { EmptyState, ErrorState, PageSkeleton } from "@/components/ui/states";
import { api } from "@/lib/api";
import type { Area, Category, User } from "@/lib/types";

export default function RequestPickupPage() {
  const preselected = useSearchParams().get("category") ?? undefined;
  const { data, error, refetch } = useQuery({
    queryKey: ["pickup-form"],
    staleTime: 0, // prices and areas must be current when the form opens
    gcTime: 0,
    refetchOnWindowFocus: false,
    queryFn: async () => {
      const [categories, areas, user] = await Promise.all([api<Category[]>("/categories"), api<Area[]>("/areas"), api<User>("/me")]);
      return { categories, areas, user };
    },
  });
  if (error) return <ErrorState error={error} onRetry={() => refetch()} />;
  if (!data) return <PageSkeleton />;
  return (
    <>
      <PageHeader title="Request a pickup" />
      {data.categories.length && data.areas.length ? <PickupWizard {...data} preselected={preselected} /> : <div className="panel"><EmptyState title="Pickups are paused">We are not taking new requests at the moment. Please check back soon.</EmptyState></div>}
    </>
  );
}
