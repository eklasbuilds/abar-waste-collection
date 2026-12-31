"use client";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Pencil, Plus } from "lucide-react";
import { useState, type ReactNode } from "react";
import { toast } from "sonner";
import { ActiveBadge } from "@/components/ui/badges";
import { ConfirmDialog, Dialog } from "@/components/ui/dialog";
import { api } from "@/lib/api";
import { DataTable, Filter, SearchBox, Sort, useList, type Column } from "./data-table";
import { PageHeader } from "./page-header";

type Entry = { _id: string; name: string; isActive: boolean; usageCount?: number };
type FormProps<T> = { item?: T; busy: boolean; onSubmit: (values: object) => void };

export const ACTIVE_OPTIONS = [["", "Active and inactive"], ["true", "Active only"], ["false", "Inactive only"]] as const;
const DEFAULTS = { sort: "name", order: "asc" };

/** Categories, areas and recycling centers all work the same way: list, add, edit, turn off, delete if unused. */
export function CatalogPage<T extends Entry>({ path, title, noun, text, columns, Form, sorts = [], details, wide }: {
  path: string;
  title: string;
  noun: string;
  text: string;
  columns: Column<T>[];
  Form: (props: FormProps<T>) => ReactNode;
  sorts?: (readonly [string, string])[];
  details?: (item: T) => ReactNode;
  wide?: boolean;
}) {
  const queryClient = useQueryClient();
  const list = useList<T>(path, DEFAULTS);
  const [editing, setEditing] = useState<T | "new">();
  const [viewing, setViewing] = useState<T>();
  const [removing, setRemoving] = useState<T>();
  const refresh = () => queryClient.invalidateQueries({ queryKey: ["list", path] });

  const save = useMutation({
    mutationFn: ({ id, body }: { id?: string; body: object }) => api(id ? `${path}/${id}` : path, { method: id ? "PATCH" : "POST", body }),
    onSuccess: (_, { id }) => {
      toast.success(id ? "Changes saved." : `${noun[0].toUpperCase()}${noun.slice(1)} added.`);
      setEditing(undefined);
      void refresh();
    },
  });
  const remove = useMutation({
    mutationFn: (item: T) => api(`${path}/${item._id}`, { method: "DELETE" }),
    onSuccess: () => toast.success("Deleted."),
    onSettled: () => {
      setRemoving(undefined);
      void refresh();
    },
  });

  const all: Column<T>[] = [
    ...columns,
    { header: "Used in", align: "right", cell: (i) => <span className="whitespace-nowrap">{i.usageCount ?? 0} request{i.usageCount === 1 ? "" : "s"}</span> },
    { header: "Status", cell: (i) => <ActiveBadge active={i.isActive} /> },
    {
      header: "Actions",
      align: "right",
      cell: (i) => (
        <div className="flex flex-wrap justify-end gap-1.5 @min-[57rem]:flex-nowrap">
          {details && <button type="button" className="btn btn-ghost btn-sm" onClick={() => setViewing(i)}>View</button>}
          <button type="button" className="btn btn-outline btn-sm" onClick={() => setEditing(i)}><Pencil className="size-3.5" aria-hidden /> Edit<span className="sr-only"> {i.name}</span></button>
          <button type="button" className="btn btn-ghost btn-sm" disabled={save.isPending} onClick={() => save.mutate({ id: i._id, body: { isActive: !i.isActive } })}>{i.isActive ? "Deactivate" : "Activate"}</button>
          {!i.usageCount && <button type="button" className="btn text-error btn-ghost btn-sm" onClick={() => setRemoving(i)}>Delete</button>}
        </div>
      ),
    },
  ];

  return (
    <>
      <PageHeader title={title} text={text}><button type="button" className="btn btn-primary" onClick={() => setEditing("new")}><Plus className="size-5" aria-hidden /> Add {noun}</button></PageHeader>
      <DataTable
        list={list}
        columns={all}
        empty={{ title: `No ${title.toLowerCase()} yet`, text: `Add the first ${noun} to get started.` }}
        filters={
          <>
            <SearchBox list={list} label="Search" />
            <Filter list={list} name="active" label="Filter by status" options={ACTIVE_OPTIONS} />
            <Sort list={list} options={[["name:asc", "Name, A to Z"], ["name:desc", "Name, Z to A"], ["createdAt:desc", "Newest first"], ...sorts]} />
          </>
        }
      />
      <Dialog open={Boolean(editing)} onClose={() => setEditing(undefined)} title={editing === "new" ? `Add ${noun}` : `Edit ${noun}`} wide={wide}>
        {editing && <Form item={editing === "new" ? undefined : editing} busy={save.isPending} onSubmit={(body) => save.mutate({ id: editing === "new" ? undefined : editing._id, body })} />}
      </Dialog>
      {details && <Dialog open={Boolean(viewing)} onClose={() => setViewing(undefined)} title={viewing?.name ?? ""}>{viewing && details(viewing)}</Dialog>}
      <ConfirmDialog open={Boolean(removing)} onClose={() => setRemoving(undefined)} title={`Delete ${removing?.name ?? noun}?`} action="Delete" busy={remove.isPending} onConfirm={() => removing && remove.mutate(removing)}>
        <p>This has never been used in a request, so it can be removed. It cannot be undone.</p>
      </ConfirmDialog>
    </>
  );
}
