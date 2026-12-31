"use client";
import { zodResolver } from "@hookform/resolvers/zod";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import type { z } from "zod";
import { SubmitButton, TextField } from "@/components/ui/form";
import { clearToken } from "@/lib/api";
import { authClient } from "@/lib/auth-client";
import { destinationFor } from "@/lib/roles";
import { registerSchema } from "@/lib/schemas";
import { GoogleButton } from "./google-button";
import { PasswordField } from "./password-field";

export function RegisterForm({ next }: { next?: string }) {
  const router = useRouter();
  const { register, handleSubmit, setError, formState } = useForm<z.infer<typeof registerSchema>>({
    resolver: zodResolver(registerSchema),
    defaultValues: { name: "", email: "", phone: "", password: "", confirm: "" },
  });
  const { errors, isSubmitting } = formState;

  const submit = handleSubmit(async ({ name, email, phone, password }) => {
    const { error } = await authClient.signUp.email({ name, email, phone, password });
    if (error?.code?.startsWith("USER_ALREADY_EXISTS")) return setError("email", { message: "This email already has an account. Log in instead." }, { shouldFocus: true });
    if (error) return setError("root", { message: error.message ?? "We could not reach the server. Please try again." });
    clearToken();
    toast.success("Your account is ready.");
    router.replace(destinationFor("customer", next));
    router.refresh();
  });

  return (
    <>
      <h1 className="text-4xl">Create an account</h1>
      <p className="mt-2 mb-8 text-soft">
        Already have one?{" "}
        <Link href={`/login${next ? `?next=${encodeURIComponent(next)}` : ""}`} className="font-semibold text-primary underline underline-offset-4">
          Log in
        </Link>
      </p>
      <GoogleButton next={next} />
      <form onSubmit={submit} noValidate className="flex flex-col gap-5">
        {errors.root && <p role="alert" className="rounded-lg bg-[#fbe4df] px-4 py-3 font-medium text-[#93290f]">{errors.root.message}</p>}
        <TextField label="Full name" autoComplete="name" error={errors.name?.message} {...register("name")} />
        <TextField label="Email address" type="email" autoComplete="email" error={errors.email?.message} {...register("email")} />
        <TextField label="Phone number" type="tel" autoComplete="tel" placeholder="01712345678" error={errors.phone?.message} {...register("phone")} />
        <PasswordField label="Password" autoComplete="new-password" hint="8 or more characters, with upper and lower case letters and a number." error={errors.password?.message} {...register("password")} />
        <PasswordField label="Confirm password" autoComplete="new-password" error={errors.confirm?.message} {...register("confirm")} />
        <SubmitButton busy={isSubmitting} className="btn-primary btn-lg">Create account</SubmitButton>
      </form>
    </>
  );
}
