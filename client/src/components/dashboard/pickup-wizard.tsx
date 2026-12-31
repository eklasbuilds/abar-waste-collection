"use client";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Check, CircleCheckBig } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Controller, useFieldArray, useForm, type FieldPath } from "react-hook-form";
import { skipOptimizer } from "@/components/site/category-card";
import { ImageUpload, SelectField, SubmitButton, TextArea, TextField } from "@/components/ui/form";
import { api } from "@/lib/api";
import { day, daysFromNow, kg, money, slot, sum } from "@/lib/format";
import { pickupSchema, type PickupForm } from "@/lib/schemas";
import { TIME_SLOTS, type Area, type Category, type CollectionRequest, type User } from "@/lib/types";
import { Facts, Panel } from "./page-header";

const STEPS = ["Categories", "Quantity", "Pickup", "Review"];
const FIELDS: FieldPath<PickupForm>[][] = [["items"], ["items"], ["phone", "address", "areaId", "preferredDate", "timeSlot", "instructions"], []];

export function PickupWizard({ categories, areas, user, preselected }: { categories: Category[]; areas: Area[]; user: User; preselected?: string }) {
  const queryClient = useQueryClient();
  const [step, setStep] = useState(0);
  const [uploads, setUploads] = useState(0);
  const heading = useRef<HTMLDivElement>(null);
  const form = useForm<PickupForm>({
    resolver: zodResolver(pickupSchema),
    mode: "onTouched",
    defaultValues: {
      items: categories.some((c) => c._id === preselected) ? [newItem(preselected!)] : [],
      phone: user.phone ?? "",
      address: user.address ?? "",
      areaId: "",
      preferredDate: "",
      timeSlot: "" as PickupForm["timeSlot"],
      instructions: "",
    },
  });
  const { register, control, trigger, getValues, handleSubmit, formState: { errors } } = form;
  const { fields, append, remove } = useFieldArray({ control, name: "items" });
  const byId = new Map(categories.map((c) => [c._id, c]));

  const submit = useMutation({
    mutationFn: (v: PickupForm) =>
      api<CollectionRequest>("/requests", {
        method: "POST",
        body: {
          ...v,
          instructions: v.instructions || undefined,
          items: v.items.map((i) => ({ ...i, description: i.description || undefined, wasteImage: i.wasteImage || undefined })),
        },
      }),
    onSuccess: () => {
      for (const key of ["stats", "list", "notifications"]) void queryClient.invalidateQueries({ queryKey: [key] });
    },
  });

  const first = useRef(true);
  useEffect(() => {
    if (first.current) first.current = false;
    else heading.current?.focus();
  }, [step, submit.isSuccess]);

  if (submit.data) {
    return (
      <div ref={heading} tabIndex={-1} className="panel flex flex-col items-center gap-4 px-6 py-14 text-center outline-none">
        <CircleCheckBig className="size-14 text-primary" aria-hidden />
        <h2 className="text-3xl">Request submitted</h2>
        <p className="max-w-md text-lg text-soft">Your request number is <strong className="text-ink">{submit.data.requestNumber}</strong>. We will let you know as soon as it is approved.</p>
        <div className="mt-2 flex flex-wrap justify-center gap-3">
          <Link href={`/dashboard/requests/${submit.data._id}`} className="btn btn-primary">View request</Link>
          <Link href="/dashboard" className="btn btn-outline">Back to overview</Link>
        </div>
      </div>
    );
  }

  const next = async () => {
    // Weights are not filled in yet on the first step, so only check that something is selected
    if (step === 0 ? !fields.length : !(await trigger(FIELDS[step], { shouldFocus: true }))) {
      if (step === 0) form.setError("items", { message: "Select at least one waste category." });
      return;
    }
    // Picking categories validates the still-empty weights, so start the next step clean
    if (step === 0) form.clearErrors("items");
    setStep(step + 1);
  };
  const values = getValues();
  const area = areas.find((a) => a._id === values.areaId);
  const fee = (item: PickupForm["items"][number]) => sum([(item.estimatedWeight || 0) * (byId.get(item.categoryId)?.pricePerKg ?? 0)]);
  const cities = [...new Set(areas.map((a) => a.city))];

  return (
    <form noValidate className="flex flex-col gap-6" onSubmit={(e) => { e.preventDefault(); if (step === 3) void handleSubmit((v) => submit.mutate(v))(); else void next(); }}>
      <ol className="grid grid-cols-4 gap-2">
        {STEPS.map((label, i) => (
          <li key={label} aria-current={i === step ? "step" : undefined} className={`border-t-4 pt-2 text-[0.9375rem] font-semibold sm:text-base ${i <= step ? "border-primary" : "border-base-300 text-soft"}`}>
            {i < step ? <button type="button" className="cursor-pointer underline underline-offset-4" onClick={() => setStep(i)}>{label}</button> : label}
          </li>
        ))}
      </ol>
      <div ref={heading} tabIndex={-1} className="outline-none">
        {step === 0 && (
          <Panel title="What do you have?">
            <fieldset>
              <legend className="mb-4 text-soft">Choose every category that applies.</legend>
              <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                {categories.map((c) => {
                  const index = fields.findIndex((f) => f.categoryId === c._id);
                  const selected = index >= 0;
                  return (
                    <label key={c._id} className={`relative flex cursor-pointer items-center gap-3 rounded-box border-2 p-2.5 has-focus-visible:outline-3 has-focus-visible:outline-info sm:flex-col sm:items-stretch ${selected ? "border-primary bg-base-200" : "border-base-300 hover:border-primary/50"}`}>
                      <input type="checkbox" className="sr-only" checked={selected} onChange={() => { if (selected) remove(index); else append(newItem(c._id), { shouldFocus: false }); form.clearErrors("items"); }} />
                      <Image src={c.image} alt="" width={240} height={160} unoptimized={skipOptimizer(c.image)} className="aspect-3/2 w-24 rounded-lg object-cover sm:w-full" />
                      <span className="grow px-1 pb-1">
                        <span className="block font-bold">{c.name}</span>
                        <span className="block text-soft">{money(c.pricePerKg)} per kg</span>
                      </span>
                      {selected && <span className="grid size-7 shrink-0 place-items-center rounded-full bg-primary text-white sm:absolute sm:top-4 sm:right-4"><Check className="size-4.5" aria-hidden /></span>}
                    </label>
                  );
                })}
              </div>
            </fieldset>
            {errors.items?.message && <p role="alert" className="mt-4 font-medium text-error">{errors.items.message}</p>}
          </Panel>
        )}
        {step === 1 && (
          <Panel title="How much is there?">
            <p className="-mt-2 mb-5 max-w-[62ch] text-soft">A rough guess is fine. The operator weighs everything at pickup, and you pay for the real weight.</p>
            <ul className="divide-y divide-base-300">
              {fields.map((field, i) => (
                <li key={field.id} className="grid gap-5 py-6 first:pt-0 last:pb-0 lg:grid-cols-[12rem_1fr_1.4fr]">
                  <div>
                    <h3 className="text-xl">{byId.get(field.categoryId)?.name}</h3>
                    <p className="text-soft">{money(byId.get(field.categoryId)?.pricePerKg ?? 0)} per kg</p>
                  </div>
                  <div className="flex flex-col gap-5">
                    <TextField label="Estimated weight (kg)" type="number" inputMode="decimal" min="0.1" step="any" error={errors.items?.[i]?.estimatedWeight?.message} {...register(`items.${i}.estimatedWeight`, { valueAsNumber: true })} />
                    <Controller
                      control={control}
                      name={`items.${i}.wasteImage`}
                      render={({ field: f }) => <ImageUpload kind="waste" label="Photo" optional value={f.value} onChange={f.onChange} onBusyChange={(busy) => setUploads((n) => n + (busy ? 1 : -1))} />}
                    />
                  </div>
                  <TextArea label="Description" optional rows={5} placeholder="For example: 3 large bags of rinsed bottles" error={errors.items?.[i]?.description?.message} {...register(`items.${i}.description`)} />
                </li>
              ))}
            </ul>
          </Panel>
        )}
        {step === 2 && (
          <Panel title="Where and when?">
            <div className="grid gap-5 md:grid-cols-2">
              <TextArea className="md:col-span-2" label="Pickup address" autoComplete="street-address" rows={2} placeholder="House, road and floor" error={errors.address?.message} {...register("address")} />
              <SelectField label="City or area" error={errors.areaId?.message} {...register("areaId")}>
                <option value="">Choose an area</option>
                {cities.map((city) => <optgroup key={city} label={city}>{areas.filter((a) => a.city === city).map((a) => <option key={a._id} value={a._id}>{a.name}</option>)}</optgroup>)}
              </SelectField>
              <TextField label="Contact phone" type="tel" autoComplete="tel" hint="The operator may call you from here." error={errors.phone?.message} {...register("phone")} />
              <TextField label="Preferred date" type="date" min={daysFromNow(0)} max={daysFromNow(90)} error={errors.preferredDate?.message} {...register("preferredDate")} />
              <SelectField label="Preferred time" error={errors.timeSlot?.message} {...register("timeSlot")}>
                <option value="">Choose a time slot</option>
                {TIME_SLOTS.map((s) => <option key={s} value={s}>{slot(s)}</option>)}
              </SelectField>
              <TextArea className="md:col-span-2" label="Instructions for the operator" optional placeholder="Gate code, which bell to ring, or a lift that is out of order" error={errors.instructions?.message} {...register("instructions")} />
            </div>
          </Panel>
        )}
        {step === 3 && (
          <Panel title="Check your request">
            <ul className="divide-y divide-base-300 border-y border-base-300">
              {values.items.map((i) => (
                <li key={i.categoryId} className="flex flex-wrap justify-between gap-x-6 gap-y-1 py-3.5">
                  <div>
                    <p className="font-bold">{byId.get(i.categoryId)?.name}</p>
                    <p className="text-soft">{kg(i.estimatedWeight)} at {money(byId.get(i.categoryId)?.pricePerKg ?? 0)} per kg</p>
                  </div>
                  <p className="font-bold tabular-nums">{money(fee(i))}</p>
                </li>
              ))}
            </ul>
            <div className="flex justify-between gap-4 py-4 text-xl font-bold"><p>Estimated fee</p><p className="tabular-nums">{money(sum(values.items.map(fee)))}</p></div>
            <div className="border-t border-base-300 pt-5">
              <Facts items={[["Pickup address", `${values.address}, ${area?.name}, ${area?.city}`], ["Preferred time", `${day(values.preferredDate)}, ${slot(values.timeSlot)}`], ["Contact phone", values.phone], ["Instructions", values.instructions]]} />
            </div>
            <p className="mt-6 rounded-lg bg-base-200 px-4 py-3">You pay nothing now. Your final fee uses these prices and the weight recorded at pickup.</p>
          </Panel>
        )}
      </div>
      <div className="flex justify-between gap-3">
        <button type="button" className={`btn btn-outline ${step === 0 ? "invisible" : ""}`} onClick={() => setStep(step - 1)} disabled={submit.isPending}>Back</button>
        <SubmitButton busy={submit.isPending} disabled={uploads > 0}>{uploads > 0 ? "Uploading photo" : step === 3 ? "Submit request" : "Continue"}</SubmitButton>
      </div>
    </form>
  );
}

const newItem = (categoryId: string): PickupForm["items"][number] => ({ categoryId, estimatedWeight: undefined as unknown as number, description: "", wasteImage: "" });
