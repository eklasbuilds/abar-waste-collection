"use client";
import { zodResolver } from "@hookform/resolvers/zod";
import Image from "next/image";
import { useState } from "react";
import { Controller, useForm } from "react-hook-form";
import type { z } from "zod";
import { CatalogPage } from "@/components/dashboard/catalog-page";
import type { Column } from "@/components/dashboard/data-table";
import { Facts } from "@/components/dashboard/page-header";
import { skipOptimizer } from "@/components/site/category-card";
import { ImageUpload, SubmitButton, TextArea, TextField, Toggle } from "@/components/ui/form";
import { money } from "@/lib/format";
import { categorySchema } from "@/lib/schemas";
import type { Category } from "@/lib/types";

const Thumb = ({ src, className }: { src: string; className: string }) => <Image src={src} alt="" width={480} height={320} unoptimized={skipOptimizer(src)} className={`rounded-md object-cover ${className}`} />;

const columns: Column<Category>[] = [
  { header: "Category", primary: true, cell: (c) => <span className="flex items-center gap-3"><Thumb src={c.image} className="h-11 w-16 shrink-0" /><span className="font-bold">{c.name}</span></span> },
  { header: "Price per kg", align: "right", cell: (c) => money(c.pricePerKg) },
];

export default function CategoriesPage() {
  return (
    <CatalogPage<Category>
      path="/admin/categories"
      title="Waste categories"
      noun="category"
      text="Price changes apply to new requests only."
      columns={columns}
      sorts={[["pricePerKg:desc", "Highest price"], ["pricePerKg:asc", "Lowest price"]]}
      Form={CategoryForm}
      wide
      details={(c) => (
        <div className="flex flex-col gap-5">
          <Thumb src={c.image} className="aspect-3/2 w-full" />
          <p>{c.description}</p>
          <Facts items={[["Price per kg", money(c.pricePerKg)], ["Status", c.isActive ? "Active" : "Inactive"], ["Used in", `${c.usageCount ?? 0} requests`], ["Accepted waste", c.examples.join(", ")]]} />
        </div>
      )}
    />
  );
}

function CategoryForm({ item, busy, onSubmit }: { item?: Category; busy: boolean; onSubmit: (values: object) => void }) {
  const [uploading, setUploading] = useState(false);
  const { register, control, handleSubmit, formState: { errors } } = useForm<z.infer<typeof categorySchema>>({
    resolver: zodResolver(categorySchema),
    defaultValues: { name: item?.name ?? "", description: item?.description ?? "", image: item?.image ?? "", examples: item?.examples.join("\n") ?? "", pricePerKg: item?.pricePerKg, isActive: item?.isActive ?? true },
  });
  return (
    <form noValidate className="grid gap-5 sm:grid-cols-2" onSubmit={handleSubmit((v) => onSubmit({ ...v, examples: v.examples.split(/[\n,]/).map((e) => e.trim()).filter(Boolean) }))}>
      <TextField label="Category name" error={errors.name?.message} {...register("name")} />
      <TextField label="Price per kg (৳)" type="number" inputMode="decimal" min="0.01" step="any" error={errors.pricePerKg?.message} {...register("pricePerKg", { valueAsNumber: true })} />
      <TextArea className="sm:col-span-2" label="Description" error={errors.description?.message} {...register("description")} />
      <TextArea label="Examples of accepted waste" optional rows={5} hint="One on each line." error={errors.examples?.message} {...register("examples")} />
      <div className="flex flex-col gap-6">
        <Controller control={control} name="image" render={({ field }) => <ImageUpload kind="categories" label="Category image" value={field.value} onChange={field.onChange} error={errors.image?.message} onBusyChange={setUploading} />} />
        <Toggle label="Active" hint="Customers can choose it in new requests." {...register("isActive")} />
      </div>
      <SubmitButton busy={busy} disabled={uploading} className="justify-self-start btn-primary sm:col-span-2">{item ? "Save changes" : "Add category"}</SubmitButton>
    </form>
  );
}
