"use client";
import { Check } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { Dialog } from "@/components/ui/dialog";
import { money } from "@/lib/format";
import type { Category } from "@/lib/types";
import { CategoryCard, skipOptimizer } from "./category-card";

export function CategoryBrowser({ categories, initial }: { categories: Category[]; initial?: string }) {
  const [openId, setOpenId] = useState(initial);
  const selected = categories.find((c) => c._id === openId);

  if (!categories.length) return <p className="text-lg text-soft">No categories are open for collection right now. Please check back soon.</p>;
  return (
    <>
      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {categories.map((c) => (
          <CategoryCard key={c._id} category={c}>
            {c.examples.length > 0 && (
              <p className="text-[0.9375rem]">
                <span className="font-bold">Accepted: </span>
                {c.examples.join(", ")}
              </p>
            )}
            <p className="mt-1 text-lg font-bold">{money(c.pricePerKg)} per kg</p>
            <div className="mt-2 grid grid-cols-2 gap-2">
              <button type="button" className="btn btn-outline" onClick={() => setOpenId(c._id)}>
                Details
              </button>
              <Link href={`/dashboard/request-pickup?category=${c._id}`} className="btn btn-primary">
                Request pickup
              </Link>
            </div>
          </CategoryCard>
        ))}
      </div>
      <Dialog open={Boolean(selected)} onClose={() => setOpenId(undefined)} title={selected?.name ?? ""}>
        {selected && (
          <>
            <div className="relative aspect-3/2 overflow-hidden rounded-lg">
              <Image src={selected.image} alt="" fill sizes="32rem" className="object-cover" unoptimized={skipOptimizer(selected.image)} />
            </div>
            <p className="mt-5">{selected.description}</p>
            {selected.examples.length > 0 && (
              <>
                <h3 className="mt-5 text-lg">What we accept</h3>
                <ul className="mt-2 grid gap-x-6 gap-y-1.5 sm:grid-cols-2">
                  {selected.examples.map((e) => (
                    <li key={e} className="flex gap-2">
                      <Check className="mt-1 size-4.5 shrink-0 text-primary" aria-hidden /> {e}
                    </li>
                  ))}
                </ul>
              </>
            )}
            <div className="mt-6 flex flex-wrap items-center justify-between gap-4 border-t border-base-300 pt-5">
              <p className="text-xl font-bold">{money(selected.pricePerKg)} per kg</p>
              <Link href={`/dashboard/request-pickup?category=${selected._id}`} className="btn btn-primary">
                Request pickup
              </Link>
            </div>
          </>
        )}
      </Dialog>
    </>
  );
}
