"use client";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import type { z } from "zod";
import { PasswordField } from "@/components/auth/password-field";
import { MonthlyChart, RankedBars } from "@/components/dashboard/charts";
import { Facts, PageHeader, Panel, StatGrid } from "@/components/dashboard/page-header";
import { ActiveBadge, StatusBadge } from "@/components/ui/badges";
import { ConfirmDialog } from "@/components/ui/dialog";
import { SubmitButton, TextField } from "@/components/ui/form";
import { ErrorState, PageSkeleton } from "@/components/ui/states";
import { api } from "@/lib/api";
import { date, kg } from "@/lib/format";
import { operatorEditSchema } from "@/lib/schemas";
import type { CollectionRequest, OperatorStats, User } from "@/lib/types";

type Details = User & { stats: OperatorStats; recent: CollectionRequest[] };

export default function OperatorPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const queryClient = useQueryClient();
  const [confirming, setConfirming] = useState<"deactivate" | "delete">();
  const { data, error, refetch } = useQuery({ queryKey: ["operator", id], queryFn: () => api<Details>(`/admin/operators/${id}`) });
  const refresh = () => {
    for (const key of [["operator", id], ["list"], ["operators"]]) void queryClient.invalidateQueries({ queryKey: key });
  };
  const update = useMutation({
    mutationFn: (body: object) => api(`/admin/operators/${id}`, { method: "PATCH", body }),
    onSuccess: () => {
      toast.success("Changes saved.");
      refresh();
    },
    onSettled: () => setConfirming(undefined),
  });
  const remove = useMutation({
    mutationFn: () => api(`/admin/operators/${id}`, { method: "DELETE" }),
    onSuccess: () => {
      toast.success("Operator deleted.");
      router.replace("/admin/operators");
      for (const key of ["list", "operators", "stats"]) void queryClient.invalidateQueries({ queryKey: [key] });
    },
    onError: () => setConfirming(undefined),
  });
  if (error) return <ErrorState error={error} onRetry={() => refetch()} />;
  if (!data) return <PageSkeleton />;
  const active = data.isActive !== false;
  const { stats } = data;

  return (
    <>
      <PageHeader title={data.name} back={{ href: "/admin/operators", label: "Operators" }}>
        <ActiveBadge active={active} />
        {active ? <button type="button" className="btn btn-outline" onClick={() => setConfirming("deactivate")}>Deactivate</button> : <button type="button" className="btn btn-primary" disabled={update.isPending} onClick={() => update.mutate({ isActive: true })}>Activate</button>}
        {stats.totalAssigned === 0 && <button type="button" className="btn btn-outline btn-error" onClick={() => setConfirming("delete")}>Delete</button>}
      </PageHeader>
      <StatGrid
        stats={[
          { label: "Assigned requests", value: stats.totalAssigned },
          { label: "Scheduled pickups", value: stats.scheduledPickups },
          { label: "Completed requests", value: stats.completed },
          { label: "New requests", value: stats.newAssigned },
          { label: "Collected, not finished", value: stats.collected },
          { label: "Total collected weight", value: kg(stats.totalWaste) },
        ]}
      />
      <div className="grid items-start gap-6 xl:grid-cols-2">
        <Panel title="Details">
          <Facts items={[["Email", data.email], ["Joined", date(data.createdAt)], ["Password", data.mustChangePassword ? "Still using a temporary one" : "Set by the operator"]]} />
          <div className="mt-6 border-t border-base-300 pt-6"><EditForm key={`${data.name}${data.phone}`} user={data} busy={update.isPending} onSubmit={(v) => update.mutate(v)} /></div>
        </Panel>
        <Panel title="Recent requests" action={<Link href={`/admin/requests?operatorId=${id}`} className="font-semibold text-primary underline-offset-4 hover:underline">See all</Link>}>
          {data.recent.length === 0 ? <p className="text-soft">Nothing has been assigned yet.</p> : (
            <ul className="divide-y divide-base-300">
              {data.recent.map((r) => (
                <li key={r._id}>
                  <Link href={`/admin/requests/${r._id}`} className="flex flex-wrap items-center justify-between gap-3 py-3 hover:text-primary">
                    <span><span className="block font-bold">{r.requestNumber}</span><span className="block text-[0.9375rem] text-soft">{r.customer.name}, {r.pickup.areaName}</span></span>
                    <StatusBadge status={r.status} />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Panel>
        <Panel title="Waste collected each month"><MonthlyChart data={stats.monthly} dataKey="weight" label="Collected weight" format={kg} /></Panel>
        <Panel title="Waste by category"><RankedBars empty="Nothing collected yet." rows={stats.byCategory.map((c) => ({ label: c.name, value: c.weight, text: kg(c.weight) }))} /></Panel>
      </div>
      <ConfirmDialog open={confirming === "deactivate"} onClose={() => setConfirming(undefined)} title={`Deactivate ${data.name}?`} action="Deactivate" busy={update.isPending} onConfirm={() => update.mutate({ isActive: false })}>
        <p>They will be logged out straight away and cannot log in or be assigned requests until you activate them again. Their records are kept.</p>
      </ConfirmDialog>
      <ConfirmDialog open={confirming === "delete"} onClose={() => setConfirming(undefined)} title={`Delete ${data.name}?`} action="Delete operator" busy={remove.isPending} onConfirm={() => remove.mutate()}>
        <p>This operator has no collection records, so the account can be removed. It cannot be undone.</p>
      </ConfirmDialog>
    </>
  );
}

function EditForm({ user, busy, onSubmit }: { user: User; busy: boolean; onSubmit: (v: object) => void }) {
  const { register, handleSubmit, resetField, formState: { errors } } = useForm<z.infer<typeof operatorEditSchema>>({ resolver: zodResolver(operatorEditSchema), defaultValues: { name: user.name, phone: user.phone ?? "", password: "" } });
  return (
    <form noValidate className="flex flex-col gap-5" onSubmit={handleSubmit(({ password, ...v }) => { onSubmit({ ...v, ...(password && { password }) }); resetField("password"); })}>
      <TextField label="Full name" autoComplete="off" error={errors.name?.message} {...register("name")} />
      <TextField label="Phone number" type="tel" autoComplete="off" error={errors.phone?.message} {...register("phone")} />
      <PasswordField label="New temporary password (optional)" autoComplete="new-password" hint="Leave empty to keep the current one. Setting it logs them out." error={errors.password?.message} {...register("password")} />
      <SubmitButton busy={busy} className="self-start btn-primary">Save changes</SubmitButton>
    </form>
  );
}
