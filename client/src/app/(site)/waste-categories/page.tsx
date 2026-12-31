import type { Metadata } from "next";
import { CatalogUnavailable } from "@/components/site/category-card";
import { CategoryBrowser } from "@/components/site/category-browser";
import { PageIntro } from "@/components/site/page-intro";
import { getPublic } from "@/lib/server";
import type { Category } from "@/lib/types";

export const metadata: Metadata = { title: "Waste categories" };

export default async function WasteCategoriesPage({ searchParams }: PageProps<"/waste-categories">) {
  const [{ open }, categories] = await Promise.all([searchParams, getPublic<Category[]>("/categories")]);
  return (
    <>
      <PageIntro title="What goes in which bag">Everything we accept, with examples and the collection price per kilogram.</PageIntro>
      <section className="wrap py-16">
        {categories ? <CategoryBrowser key={String(open)} categories={categories} initial={typeof open === "string" ? open : undefined} /> : <CatalogUnavailable />}
      </section>
    </>
  );
}
