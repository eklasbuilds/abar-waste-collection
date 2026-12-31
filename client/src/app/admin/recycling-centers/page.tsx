"use client";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import type { z } from "zod";
import { CatalogPage } from "@/components/dashboard/catalog-page";
import type { Column } from "@/components/dashboard/data-table";
import { SubmitButton, TextArea, TextField, Toggle } from "@/components/ui/form";
import { centerSchema } from "@/lib/schemas";
import type { Center } from "@/lib/types";

const columns: Column<Center>[] = [
  { header: "Center", primary: true, cell: (c) => <span className="font-bold">{c.name}</span> },
  { header: "Address", cell: (c) => c.address },
  { header: "Description", cell: (c) => c.description || "None" },
];

export default function RecyclingCentersPage() {
  return <CatalogPage<Center> path="/admin/recycling-centers" title="Recycling centers" noun="center" text="Operators choose from the active centers when they record recycling." columns={columns} Form={CenterForm} />;
}

function CenterForm({ item, busy, onSubmit }: { item?: Center; busy: boolean; onSubmit: (values: object) => void }) {
  const { register, handleSubmit, formState: { errors } } = useForm<z.infer<typeof centerSchema>>({
    resolver: zodResolver(centerSchema),
    defaultValues: { name: item?.name ?? "", address: item?.address ?? "", description: item?.description ?? "", isActive: item?.isActive ?? true },
  });
  return (
    <form noValidate className="flex flex-col gap-5" onSubmit={handleSubmit(onSubmit)}>
      <TextField label="Center name" error={errors.name?.message} {...register("name")} />
      <TextField label="Address" error={errors.address?.message} {...register("address")} />
      <TextArea label="Description" optional error={errors.description?.message} {...register("description")} />
      <Toggle label="Active" hint="Operators can send waste here." {...register("isActive")} />
      <SubmitButton busy={busy} className="self-start btn-primary">{item ? "Save changes" : "Add center"}</SubmitButton>
    </form>
  );
}
