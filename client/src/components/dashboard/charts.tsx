"use client";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { REQUEST_LOOK } from "@/components/ui/badges";
import { kg, monthName } from "@/lib/format";
import { REQUEST_STATUSES, type RequestStatus } from "@/lib/types";

const GREEN = "#0e8a5b";
const AMBER = "#e2933a";
const INK = "#4a6057";
const GRID = "#e4ece6";
const None = ({ children }: { children: string }) => <p className="grid h-40 place-items-center text-center text-soft">{children}</p>;

/** One measure per month. Hover, tap or focus shows the exact value; the table below carries all of them. */
export function MonthlyChart<K extends string>({ data, dataKey, label, format }: { data: ({ month: string } & Record<K, number>)[]; dataKey: K; label: string; format: (n: number) => string }) {
  if (data.every((d) => d[dataKey] === 0)) return <None>Nothing recorded in this period yet.</None>;
  return (
    <figure>
      <div className="h-60" role="img" aria-label={`${label} by month`}>
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} margin={{ top: 8, right: 0, bottom: 0, left: 0 }}>
            <CartesianGrid vertical={false} stroke={GRID} />
            <XAxis dataKey="month" interval="equidistantPreserveStart" tickFormatter={(m: string) => monthName(m)} tickLine={false} axisLine={{ stroke: "#b9c9c0" }} tick={{ fill: INK, fontSize: 13 }} />
            <YAxis width={52} tickLine={false} axisLine={false} allowDecimals={false} tick={{ fill: INK, fontSize: 14 }} tickFormatter={(n: number) => new Intl.NumberFormat("en-US", { notation: "compact" }).format(n)} />
            <Tooltip
              cursor={{ fill: "#f1f6f2" }}
              content={({ active, payload }) => {
                const row = payload?.[0]?.payload as (typeof data)[number] | undefined;
                return active && row ? (
                  <div className="panel px-3 py-2 shadow-md">
                    <p className="text-sm text-soft">{monthName(row.month, "long")}</p>
                    <p className="font-bold">{format(row[dataKey])}</p>
                  </div>
                ) : null;
              }}
            />
            <Bar dataKey={dataKey as string} name={label} fill={GREEN} radius={[4, 4, 0, 0]} maxBarSize={26} isAnimationActive={false} />
          </BarChart>
        </ResponsiveContainer>
      </div>
      <DataView headers={["Month", label]} rows={data.map((d) => [monthName(d.month, "long"), format(d[dataKey])])} />
    </figure>
  );
}

function DataView({ headers, rows }: { headers: string[]; rows: string[][] }) {
  return (
    <details className="mt-3 text-[0.9375rem]">
      <summary className="cursor-pointer font-semibold text-primary">Show as table</summary>
      <table className="mt-2 w-full text-left">
        <thead><tr>{headers.map((h, i) => <th key={h} scope="col" className={`py-1 font-semibold ${i ? "text-right" : ""}`}>{h}</th>)}</tr></thead>
        <tbody className="divide-y divide-base-300">{rows.map((r) => <tr key={r[0]}>{r.map((c, i) => <td key={i} className={`py-1 ${i ? "text-right tabular-nums" : ""}`}>{c}</td>)}</tr>)}</tbody>
      </table>
    </details>
  );
}

/** Horizontal bars with every value printed, for comparing named things. */
export function RankedBars({ rows, empty }: { rows: { label: string; value: number; text: string; note?: string }[]; empty: string }) {
  const max = Math.max(...rows.map((r) => r.value), 0);
  if (!max) return <None>{empty}</None>;
  return (
    <ul className="flex flex-col gap-3.5">
      {rows.map((r) => (
        <li key={r.label}>
          <div className="flex items-baseline justify-between gap-4">
            <span className="min-w-0 truncate">{r.label}{r.note && <span className="text-soft"> · {r.note}</span>}</span>
            <span className="shrink-0 font-bold tabular-nums">{r.text}</span>
          </div>
          <div className="mt-1 h-2.5 rounded-r-[4px] bg-[#0e8a5b]" style={{ width: r.value ? `max(4px, ${(r.value / max) * 100}%)` : 0 }} />
        </li>
      ))}
    </ul>
  );
}

export function StatusBars({ statuses }: { statuses: { status: RequestStatus; count: number }[] }) {
  const rows = REQUEST_STATUSES.map((s) => ({ s, count: statuses.find((x) => x.status === s)?.count ?? 0 })).filter((r) => r.count);
  return <RankedBars empty="No requests yet." rows={rows.map((r) => ({ label: REQUEST_LOOK[r.s].label, value: r.count, text: String(r.count) }))} />;
}

export function RecyclingSplit({ recycled, rest }: { recycled: number; rest: number }) {
  const total = recycled + rest;
  if (!total) return <None>Nothing has been sorted yet.</None>;
  const share = Math.round((recycled / total) * 1000) / 10;
  const parts = [
    { label: "Recycled", value: recycled, share, color: GREEN },
    { label: "Not recyclable", value: rest, share: Math.round((100 - share) * 10) / 10, color: AMBER },
  ];
  return (
    <div>
      <p className="text-5xl leading-none font-bold tracking-tight [font-stretch:112%]">{share}%</p>
      <p className="mt-2 text-soft">of sorted waste was recycled</p>
      <div className="mt-6 flex h-6 gap-0.5" role="img" aria-label={`${share}% recycled, ${parts[1].share}% not recyclable`}>
        {parts.map((p) => p.value > 0 && <div key={p.label} title={`${p.label}: ${kg(p.value)}`} className="first:rounded-l last:rounded-r" style={{ width: `${p.share}%`, background: p.color }} />)}
      </div>
      <dl className="mt-4 flex flex-col gap-2">
        {parts.map((p) => (
          <div key={p.label} className="flex items-center gap-2.5">
            <span className="size-3 rounded-sm" style={{ background: p.color }} aria-hidden />
            <dt className="grow">{p.label}</dt>
            <dd className="font-bold tabular-nums">{kg(p.value)} ({p.share}%)</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
