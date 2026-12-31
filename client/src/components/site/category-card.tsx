import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import type { Category } from "@/lib/types";

/** Illustrations are SVG and local dev uploads are on localhost; neither needs the optimizer. */
export const skipOptimizer = (src: string) => src.endsWith(".svg") || !src.startsWith("https://");

export function CategoryCard({ category, children }: { category: Category; children?: ReactNode }) {
  return (
    <article className="panel flex h-full flex-col overflow-hidden">
      <div className="relative aspect-3/2 bg-base-200">
        <Image src={category.image} alt="" fill sizes="(min-width: 1024px) 25vw, (min-width: 640px) 50vw, 100vw" className="object-cover" unoptimized={skipOptimizer(category.image)} />
      </div>
      <div className="flex grow flex-col gap-2 p-5">
        <h3 className="text-xl">{category.name}</h3>
        <p className="line-clamp-4 grow text-soft">{category.description}</p>
        {children ?? (
          <Link href={`/waste-categories?open=${category._id}`} className="mt-2 font-semibold text-primary underline decoration-2 underline-offset-4 hover:decoration-hivis">
            Learn more<span className="sr-only"> about {category.name}</span>
          </Link>
        )}
      </div>
    </article>
  );
}
export const CatalogUnavailable = () => (
  <p className="panel p-6 font-semibold" role="status">We could not load the waste categories right now. Please refresh the page in a moment.</p>
);
