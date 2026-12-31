"use client";
import { ImagePlus, X } from "lucide-react";
import { useId, useRef, useState, type ComponentProps, type ReactNode } from "react";
import { toast } from "sonner";
import { api, errorMessage } from "@/lib/api";

type FieldProps = { label: string; error?: string; hint?: string; optional?: boolean; className?: string };

export function Field({
  label,
  error,
  hint,
  optional,
  className = "",
  children,
}: FieldProps & { children: (props: { id: string; "aria-invalid": boolean; "aria-describedby"?: string }) => ReactNode }) {
  const id = useId();
  const note = error ?? hint;
  return (
    <div className={`flex flex-col gap-1.5 ${className}`}>
      <label htmlFor={id} className="font-semibold">
        {label}
        {optional && <span className="font-normal text-soft"> (optional)</span>}
      </label>
      {children({ id, "aria-invalid": Boolean(error), "aria-describedby": note ? `${id}-note` : undefined })}
      {note && (
        <p id={`${id}-note`} className={`text-[0.9375rem] leading-snug ${error ? "font-medium text-error" : "text-soft"}`}>
          {note}
        </p>
      )}
    </div>
  );
}

export function TextField({ label, error, hint, optional, className, ...input }: FieldProps & ComponentProps<"input">) {
  return (
    <Field {...{ label, error, hint, optional, className }}>
      {(props) => <input {...input} {...props} className={`input ${error ? "input-error" : ""}`} />}
    </Field>
  );
}
export function TextArea({ label, error, hint, optional, className, ...input }: FieldProps & ComponentProps<"textarea">) {
  return (
    <Field {...{ label, error, hint, optional, className }}>
      {(props) => <textarea rows={3} {...input} {...props} className={`textarea ${error ? "textarea-error" : ""}`} />}
    </Field>
  );
}
export function SelectField({ label, error, hint, optional, className, children, ...input }: FieldProps & ComponentProps<"select">) {
  return (
    <Field {...{ label, error, hint, optional, className }}>
      {(props) => (
        <select {...input} {...props} className={`select ${error ? "select-error" : ""}`}>
          {children}
        </select>
      )}
    </Field>
  );
}
export function Toggle({ label, hint, ...input }: { label: string; hint?: string } & ComponentProps<"input">) {
  return (
    <label className="flex cursor-pointer items-center gap-3">
      <input type="checkbox" className="toggle toggle-primary" {...input} />
      <span>
        <span className="block font-semibold">{label}</span>
        {hint && <span className="block text-[0.9375rem] leading-snug text-soft">{hint}</span>}
      </span>
    </label>
  );
}

export function SubmitButton({ busy, children, className = "btn-primary", ...props }: { busy: boolean } & ComponentProps<"button">) {
  return (
    <button type="submit" {...props} disabled={busy || props.disabled} className={`btn ${className}`}>
      {busy && <span className="loading loading-spinner loading-sm" aria-hidden />}
      {children}
    </button>
  );
}

const MAX_BYTES = 4 * 1024 * 1024;
const TYPES = ["image/jpeg", "image/png", "image/webp"];

export function ImageUpload({
  kind,
  value,
  onChange,
  label,
  error,
  optional,
  onBusyChange,
}: {
  kind: "categories" | "profiles" | "waste" | "proofs";
  value: string;
  onChange: (url: string) => void;
  label: string;
  error?: string;
  optional?: boolean;
  onBusyChange?: (busy: boolean) => void;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);

  const upload = async (file: File) => {
    if (!TYPES.includes(file.type)) return toast.error("Upload a JPG, PNG or WebP image.");
    if (file.size > MAX_BYTES) return toast.error("Images must be 4 MB or smaller.");
    const body = new FormData();
    body.append("image", file);
    setBusy(true);
    onBusyChange?.(true);
    try {
      onChange((await api<{ url: string }>(`/uploads/${kind}`, { method: "POST", body })).url);
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusy(false);
      onBusyChange?.(false);
    }
  };

  return (
    <Field label={label} error={error} optional={optional} hint="JPG, PNG or WebP, up to 4 MB.">
      {(props) => (
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => input.current?.click()}
            disabled={busy}
            aria-label={value ? `Replace ${label.toLowerCase()}` : `Choose ${label.toLowerCase()}`}
            className={`grid h-24 w-32 shrink-0 cursor-pointer place-items-center overflow-hidden rounded-lg border-2 border-dashed bg-base-200 hover:border-primary ${error ? "border-error" : "border-base-300"}`}
          >
            {busy ? (
              <span className="loading loading-spinner text-primary" aria-label="Uploading" />
            ) : value ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={value} alt="" className="size-full object-cover" />
            ) : (
              <ImagePlus className="size-7 text-soft" aria-hidden />
            )}
          </button>
          <input
            {...props}
            ref={input}
            type="file"
            accept={TYPES.join(",")}
            className="sr-only"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) void upload(file);
              e.target.value = "";
            }}
          />
          {value && !busy && (
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => onChange("")}>
              <X className="size-4" aria-hidden /> Remove
            </button>
          )}
        </div>
      )}
    </Field>
  );
}
