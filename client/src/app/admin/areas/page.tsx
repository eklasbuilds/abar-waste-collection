"use client";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import type { z } from "zod";
import { CatalogPage } from "@/components/dashboard/catalog-page";
import type { Column } from "@/components/dashboard/data-table";
import { SubmitButton, TextArea, TextField, Toggle } from "@/components/ui/form";
import { areaSchema } from "@/lib/schemas";
import type { Area } from "@/lib/types";

const columns: Column<Area>[] = [
  { header: "Area", primary: true, cell: (a) => <span className="font-bold">{a.name}</span> },
  { header: "City or district", cell: (a) => a.city },
  { header: "Description", cell: (a) => a.description },
];

export default function AreasPage() {
  return <CatalogPage<Area> path="/admin/areas" title="Collection areas" noun="area" text="Customers can only book pickups in active areas." columns={columns} Form={AreaForm} />;
}

function AreaForm({ item, busy, onSubmit }: { item?: Area; busy: boolean; onSubmit: (values: object) => void }) {
  const { register, handleSubmit, formState: { errors } } = useForm<z.infer<typeof areaSchema>>({
    resolver: zodResolver(areaSchema),
    defaultValues: { name: item?.name ?? "", city: item?.city ?? "", description: item?.description ?? "", isActive: item?.isActive ?? true },
  });
  return (
    <form noValidate className="flex flex-col gap-5" onSubmit={handleSubmit(onSubmit)}>
      <TextField label="Area name" error={errors.name?.message} {...register("name")} />
      <TextField label="City or district" error={errors.city?.message} {...register("city")} />
      <TextArea label="Short description" error={errors.description?.message} {...register("description")} />
      <Toggle label="Active" hint="Customers can book pickups here." {...register("isActive")} />
      <SubmitButton busy={busy} className="self-start btn-primary">{item ? "Save changes" : "Add area"}</SubmitButton>
    </form>
  );
}
