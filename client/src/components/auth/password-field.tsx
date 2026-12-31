"use client";
import { Eye, EyeOff } from "lucide-react";
import { useState, type ComponentProps } from "react";
import { Field } from "@/components/ui/form";

export function PasswordField({ label, error, hint, ...input }: { label: string; error?: string; hint?: string } & ComponentProps<"input">) {
  const [shown, setShown] = useState(false);
  return (
    <Field label={label} error={error} hint={hint}>
      {(props) => (
        <div className="relative">
          <input {...input} {...props} type={shown ? "text" : "password"} className={`input pr-12 ${error ? "input-error" : ""}`} />
          <button type="button" className="btn absolute top-1/2 right-1 z-10 -translate-y-1/2 btn-square btn-ghost btn-sm" onClick={() => setShown(!shown)} aria-label={shown ? "Hide password" : "Show password"}>
            {shown ? <EyeOff className="size-4.5" /> : <Eye className="size-4.5" />}
          </button>
        </div>
      )}
    </Field>
  );
}
