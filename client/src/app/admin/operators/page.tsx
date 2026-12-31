"use client";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { UserPlus } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import type { z } from "zod";
import { PasswordField } from "@/components/auth/password-field";
import { ACTIVE_OPTIONS } from "@/components/dashboard/catalog-page";
import { DataTable, Filter, SearchBox, Sort, useList, type Column } from "@/components/dashboard/data-table";
import { PageHeader } from "@/components/dashboard/page-header";
import { Avatar } from "@/components/ui/avatar";
import { ActiveBadge } from "@/components/ui/badges";
import { Dialog } from "@/components/ui/dialog";
import { SubmitButton, TextField } from "@/components/ui/form";
import { api, ApiError } from "@/lib/api";
import { operatorSchema } from "@/lib/schemas";
import type { Operator } from "@/lib/types";

const columns: Column<Operator>[] = [
  {
    header: "Operator",
    primary: true,
    cell: (o) => (
      <span className="flex items-center gap-3">
        <Avatar name={o.name} image={o.image} />
        <span className="min-w-0">
          <Link href={`/admin/operators/${o._id}`} className="block font-bold text-primary underline-offset-4 hover:underline">{o.name}</Link>
          <span className="block text-[0.9375rem] text-soft">{o.email}</span>
        </span>
      </span>
    ),
  },
  { header: "Phone", cell: (o) => o.phone },
  { header: "Open requests", align: "right", cell: (o) => o.openCount },
  { header: "All requests", align: "right", cell: (o) => o.assignedCount },
  { header: "Status", cell: (o) => <ActiveBadge active={o.isActive !== false} /> },
  { header: "Details", align: "right", cell: (o) => <Link href={`/admin/operators/${o._id}`} className="btn btn-outline btn-sm">Manage<span className="sr-only"> {o.name}</span></Link> },
];

export default function OperatorsPage() {
  const list = useList<Operator>("/admin/operators", { sort: "createdAt", order: "desc" });
  const [adding, setAdding] = useState(false);
  return (
    <>
      <PageHeader title="Operators"><button type="button" className="btn btn-primary" onClick={() => setAdding(true)}><UserPlus className="size-5" aria-hidden /> Add operator</button></PageHeader>
      <DataTable
        list={list}
        columns={columns}
        empty={{ title: "No operators yet", text: "Add one so you can approve and assign requests." }}
        filters={
          <>
            <SearchBox list={list} label="Search name, email or phone" />
            <Filter list={list} name="active" label="Filter by status" options={ACTIVE_OPTIONS} />
            <Sort list={list} options={[["createdAt:desc", "Newest first"], ["createdAt:asc", "Oldest first"], ["name:asc", "Name, A to Z"]]} />
          </>
        }
      />
      <Dialog open={adding} onClose={() => setAdding(false)} title="Add operator"><AddOperator onDone={() => setAdding(false)} /></Dialog>
    </>
  );
}

function AddOperator({ onDone }: { onDone: () => void }) {
  const queryClient = useQueryClient();
  const { register, handleSubmit, setError, formState: { errors } } = useForm<z.infer<typeof operatorSchema>>({ resolver: zodResolver(operatorSchema), defaultValues: { name: "", email: "", phone: "", password: "" } });
  const create = useMutation({
    mutationFn: (body: z.infer<typeof operatorSchema>) => api("/admin/operators", { method: "POST", body }),
    onSuccess: () => {
      toast.success("Operator added. Share the temporary password with them privately.");
      for (const key of ["list", "operators"]) void queryClient.invalidateQueries({ queryKey: [key] });
      onDone();
    },
    onError: (e) => {
      if (e instanceof ApiError && e.code === "DUPLICATE") setError("email", { message: e.message });
    },
  });
  return (
    <form noValidate className="flex flex-col gap-5" onSubmit={handleSubmit((v) => create.mutate(v))}>
      <TextField label="Full name" autoComplete="off" error={errors.name?.message} {...register("name")} />
      <TextField label="Email address" type="email" autoComplete="off" error={errors.email?.message} {...register("email")} />
      <TextField label="Phone number" type="tel" autoComplete="off" placeholder="01712345678" error={errors.phone?.message} {...register("phone")} />
      <PasswordField label="Temporary password" autoComplete="new-password" hint="They will be asked to change it. Use 8 or more characters, with upper and lower case letters and a number." error={errors.password?.message} {...register("password")} />
      <SubmitButton busy={create.isPending} className="self-start btn-primary">Add operator</SubmitButton>
    </form>
  );
}
