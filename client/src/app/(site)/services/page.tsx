import { Building2, ClipboardCheck, House, Recycle } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { CatalogUnavailable, CategoryCard } from "@/components/site/category-card";
import { PageIntro } from "@/components/site/page-intro";
import { money } from "@/lib/format";
import { getPublic } from "@/lib/server";
import type { Category } from "@/lib/types";

export const metadata: Metadata = { title: "Services" };

const SERVICES = [
  { icon: House, title: "Home collection", text: "One bag or a full clear-out. Pick a two-hour window and an operator comes to your door." },
  { icon: Building2, title: "Business collection", text: "For shops, offices, cafes and workshops that need cardboard, bottles or scrap taken away." },
  { icon: ClipboardCheck, title: "Weighing and sorting", text: "Each category is weighed separately at pickup, then sorted into what can and cannot be recycled." },
  { icon: Recycle, title: "Recycling report", text: "Every finished request shows the recovered weight and the center that processed it." },
];

export default async function ServicesPage() {
  const categories = await getPublic<Category[]>("/categories");
  return (
    <>
      <PageIntro title="Collection that ends in recycling">We pick up sorted waste from homes and businesses, weigh it, and make sure as much as possible is used again.</PageIntro>
      <section className="wrap py-20">
        <h2 className="title-section">What we do</h2>
        <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {SERVICES.map(({ icon: Icon, title, text }) => (
            <article key={title} className="panel flex h-full flex-col p-6">
              <Icon className="size-9 text-primary" strokeWidth={1.75} aria-hidden />
              <h3 className="mt-5 text-xl">{title}</h3>
              <p className="mt-2 text-soft">{text}</p>
            </article>
          ))}
        </div>
      </section>
      <section className="bg-base-200">
        <div className="wrap py-20">
          <h2 className="title-section">Collection services by waste type</h2>
          <p className="mt-3 max-w-[60ch] text-lg text-soft">You can put several types in one request. Prices are per kilogram.</p>
          <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {categories ? (
              categories.map((c) => (
                <CategoryCard key={c._id} category={c}>
                  <p className="mt-1 text-lg font-bold">{money(c.pricePerKg)} per kg</p>
                  <Link href={`/dashboard/request-pickup?category=${c._id}`} className="btn mt-2 btn-primary">
                    Request pickup
                  </Link>
                </CategoryCard>
              ))
            ) : (
              <CatalogUnavailable />
            )}
          </div>
        </div>
      </section>
    </>
  );
}
