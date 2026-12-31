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
import { loginSchema } from "@/lib/schemas";
import type { Role } from "@/lib/types";
import { GoogleButton } from "./google-button";
import { PasswordField } from "./password-field";

const OAUTH_ERRORS: Record<string, string> = {
  account_not_linked: "You already have an account with that email. Log in with your password instead.",
  access_denied: "Google login was cancelled.",
  ACCOUNT_INACTIVE: "This account has been deactivated. Contact the administrator.",
};

export function LoginForm({ next, errorCode }: { next?: string; errorCode?: string }) {
  const router = useRouter();
  const { register, handleSubmit, setError, formState } = useForm<z.infer<typeof loginSchema>>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: "", password: "" },
  });
  const { errors, isSubmitting } = formState;
  const problem = errors.root?.message ?? (errorCode && (OAUTH_ERRORS[errorCode] ?? "We could not log you in with Google. Please try again."));

  const submit = handleSubmit(async (values) => {
    const { data, error } = await authClient.signIn.email(values);
    if (error) {
      const message =
        error.status === 401 ? "That email and password do not match." : error.status === 429 ? "Too many attempts. Wait a few seconds and try again." : (error.message ?? "We could not reach the server. Please try again.");
      return setError("root", { message });
    }
    clearToken();
    toast.success(`Welcome back, ${data.user.name.split(" ")[0]}.`);
    router.replace(destinationFor((data.user as unknown as { role: Role }).role, next));
    router.refresh();
  });

  return (
    <>
      <h1 className="text-4xl">Log in</h1>
      <p className="mt-2 mb-8 text-soft">
        New here?{" "}
        <Link href={`/register${next ? `?next=${encodeURIComponent(next)}` : ""}`} className="font-semibold text-primary underline underline-offset-4">
          Create an account
        </Link>
      </p>
      <GoogleButton next={next} />
      <form onSubmit={submit} noValidate className="flex flex-col gap-5">
        {problem && <p role="alert" className="rounded-lg bg-[#fbe4df] px-4 py-3 font-medium text-[#93290f]">{problem}</p>}
        <TextField label="Email address" type="email" autoComplete="email" error={errors.email?.message} {...register("email")} />
        <PasswordField label="Password" autoComplete="current-password" error={errors.password?.message} {...register("password")} />
        <SubmitButton busy={isSubmitting} className="btn-primary btn-lg">Log in</SubmitButton>
      </form>
    </>
  );
}
