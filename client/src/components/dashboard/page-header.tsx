import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";

export function PageHeader({ title, text, back, children }: { title: string; text?: ReactNode; back?: { href: string; label: string }; children?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-4">
      <div>
        {back && <Link href={back.href} className="mb-2 inline-flex items-center gap-1.5 font-semibold text-primary underline-offset-4 hover:underline"><ArrowLeft className="size-4" aria-hidden /> {back.label}</Link>}
        <h1 className="text-3xl">{title}</h1>
        {text && <p className="mt-1.5 text-soft">{text}</p>}
      </div>
      {children && <div className="flex flex-wrap items-center gap-2">{children}</div>}
    </div>
  );
}

export function StatGrid({ stats }: { stats: { label: string; value: string | number; href?: string }[] }) {
  return (
    <dl className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3">
      {stats.map((s) => (
        <div key={s.label} className={`panel relative p-4 sm:p-5 ${s.href ? "hover:border-primary" : ""}`}>
          <dt className="leading-snug text-soft">
            {s.href ? <Link href={s.href} className="after:absolute after:inset-0 after:content-['']">{s.label}</Link> : s.label}
          </dt>
          <dd className="mt-1.5 text-2xl leading-none font-bold tracking-tight [font-stretch:112%] sm:text-3xl">{s.value}</dd>
        </div>
      ))}
    </dl>
  );
}

export function Panel({ title, action, children, className = "" }: { title: string; action?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={`panel min-w-0 p-5 sm:p-6 ${className}`}>
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-xl">{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}

/** Label and value pairs used on every details page. */
export function Facts({ items, className = "sm:grid-cols-2" }: { items: [string, ReactNode][]; className?: string }) {
  return (
    <dl className={`grid gap-x-8 gap-y-4 ${className}`}>
      {items.filter(([, value]) => value !== undefined && value !== null && value !== "").map(([label, value]) => (
        <div key={label} className="min-w-0">
          <dt className="text-[0.9375rem] text-soft">{label}</dt>
          <dd className="font-semibold wrap-anywhere">{value}</dd>
        </div>
      ))}
    </dl>
  );
}
