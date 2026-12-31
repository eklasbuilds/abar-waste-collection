"use client";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { ChevronLeft, ChevronRight, Search } from "lucide-react";
import { usePathname, useSearchParams } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { EmptyState, ErrorState, Skeleton } from "@/components/ui/states";
import { api, query } from "@/lib/api";
import type { Page } from "@/lib/types";

/** Keeps search, filters, sorting and page in the URL, so back, refresh and shared links all work. */
export function useList<T>(path: string, defaults: Record<string, string> = {}) {
  const pathname = usePathname();
  const search = useSearchParams();
  const values: Record<string, string> = { ...defaults, ...Object.fromEntries(search) };
  const set = (changes: Record<string, string>) => {
    const next = { ...values, page: "", ...changes };
    const params = Object.fromEntries(Object.entries(next).filter(([k, v]) => v !== "" && v !== defaults[k]));
    window.history.replaceState(null, "", `${pathname}${query(params)}`);
  };
  const result = useQuery({
    queryKey: ["list", path, values],
    queryFn: () => api<Page<T>>(`${path}${query(values)}`),
    placeholderData: keepPreviousData,
  });
  const isFiltered = Object.entries(values).some(([k, v]) => v && k !== "page" && v !== defaults[k]);
  return { ...result, values, set, isFiltered, clear: () => window.history.replaceState(null, "", pathname) };
}
type List<T> = ReturnType<typeof useList<T>>;

export function SearchBox({ list, label }: { list: List<unknown>; label: string }) {
  const current = list.values.q ?? "";
  const [text, setText] = useState(current);
  const [seen, setSeen] = useState(current);
  // Follow outside changes such as "Clear filters" or the back button
  if (current !== seen) {
    setSeen(current);
    setText(current);
  }
  const { set } = list;
  useEffect(() => {
    if (text.trim() === current) return;
    const timer = setTimeout(() => set({ q: text.trim() }), 350);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only typing should start the timer
  }, [text]);
  return (
    <label className="input grow sm:max-w-sm">
      <Search className="size-4.5 text-soft" aria-hidden />
      <input type="search" value={text} onChange={(e) => setText(e.target.value)} placeholder={label} aria-label={label} />
    </label>
  );
}

export function Filter({ list, name, label, options }: { list: List<unknown>; name: string; label: string; options: readonly (readonly [string, string])[] }) {
  return (
    <select className="select w-auto! max-w-full grow sm:grow-0" aria-label={label} value={list.values[name] ?? ""} onChange={(e) => list.set({ [name]: e.target.value })}>
      {options.map(([value, text]) => <option key={value} value={value}>{text}</option>)}
    </select>
  );
}
/** One select that sets both the sort field and its direction. */
export function Sort({ list, options }: { list: List<unknown>; options: readonly (readonly [string, string])[] }) {
  return (
    <select
      className="select w-auto! max-w-full grow sm:grow-0"
      aria-label="Sort by"
      value={`${list.values.sort}:${list.values.order}`}
      onChange={(e) => {
        const [sort, order] = e.target.value.split(":");
        list.set({ sort, order });
      }}
    >
      {options.map(([value, text]) => <option key={value} value={value}>{text}</option>)}
    </select>
  );
}

export type Column<T> = { header: string; cell: (row: T) => ReactNode; align?: "right"; primary?: boolean };

/** A table on wide screens. Below that each row becomes a card, so nothing ever scrolls sideways. */
export function DataTable<T extends { _id: string }>({ list, columns, empty, filters }: { list: List<T>; columns: Column<T>[]; empty: { title: string; text: ReactNode }; filters?: ReactNode }) {
  const { data, error, isPending, isPlaceholderData, refetch } = list;
  const page = data?.page ?? 1;
  return (
    <div className="@container flex flex-col gap-4">
      {filters && (
        <div className="flex flex-wrap items-center gap-3">
          {filters}
          {list.isFiltered && <button type="button" className="btn btn-ghost btn-sm" onClick={list.clear}>Clear filters</button>}
        </div>
      )}
      {error && !data ? (
        <ErrorState error={error} onRetry={() => refetch()} />
      ) : isPending ? (
        <div className="panel flex flex-col gap-3 p-5" role="status" aria-label="Loading">{Array.from({ length: 6 }, (_, i) => <Skeleton key={i} className="h-11" />)}</div>
      ) : data!.items.length === 0 ? (
        <div className="panel">
          {list.isFiltered ? <EmptyState title="No matches">Try a different search, or clear the filters.</EmptyState> : <EmptyState title={empty.title}>{empty.text}</EmptyState>}
        </div>
      ) : (
        <div className={`transition-opacity ${isPlaceholderData ? "opacity-60" : ""}`} aria-busy={isPlaceholderData}>
          <div className="panel hidden overflow-x-auto @min-[57rem]:block">
            <table className="w-full text-left text-base">
              <thead className="border-b border-base-300 bg-base-200 text-[0.9375rem]">
                <tr>{columns.map((c) => <th key={c.header} scope="col" className={`px-2.5 py-3 font-semibold first:pl-4 last:pr-4 ${c.align === "right" ? "text-right" : ""}`}>{c.header}</th>)}</tr>
              </thead>
              <tbody className="divide-y divide-base-300">
                {data!.items.map((row) => (
                  <tr key={row._id}>{columns.map((c) => <td key={c.header} className={`px-2.5 py-3.5 align-middle first:pl-4 last:pr-4 ${c.align === "right" ? "text-right tabular-nums" : ""}`}>{c.cell(row)}</td>)}</tr>
                ))}
              </tbody>
            </table>
          </div>
          <ul className="grid gap-3 @min-[42rem]:grid-cols-2 @min-[57rem]:hidden">
            {data!.items.map((row) => (
              <li key={row._id} className="panel min-w-0 p-4">
                <dl className="flex flex-col gap-2.5">
                  {columns.map((c) => (
                    <div key={c.header} className={c.primary ? "border-b border-base-300 pb-2.5" : "flex items-center justify-between gap-4"}>
                      <dt className={c.primary ? "sr-only" : "shrink-0 text-[0.9375rem] text-soft"}>{c.header}</dt>
                      <dd className={`min-w-0 wrap-anywhere ${c.primary ? "" : "text-right"}`}>{c.cell(row)}</dd>
                    </div>
                  ))}
                </dl>
              </li>
            ))}
          </ul>
        </div>
      )}
      {data && data.total > 0 && (
        <nav aria-label="Pages" className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-soft">{(page - 1) * data.limit + 1} to {Math.min(page * data.limit, data.total)} of {data.total}</p>
          {data.pages > 1 && (
            <div className="flex items-center gap-2">
              <button type="button" className="btn btn-outline btn-sm" disabled={page <= 1} onClick={() => list.set({ page: String(page - 1) })}><ChevronLeft className="size-4" aria-hidden /> Previous</button>
              <span className="px-1 tabular-nums">Page {page} of {data.pages}</span>
              <button type="button" className="btn btn-outline btn-sm" disabled={page >= data.pages} onClick={() => list.set({ page: String(page + 1) })}>Next <ChevronRight className="size-4" aria-hidden /></button>
            </div>
          )}
        </nav>
      )}
    </div>
  );
}
