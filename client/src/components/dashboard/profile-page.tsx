"use client";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import type { z } from "zod";
import { PasswordField } from "@/components/auth/password-field";
import { ImageUpload, SubmitButton, TextArea, TextField } from "@/components/ui/form";
import { ErrorState, PageSkeleton } from "@/components/ui/states";
import { api, ApiError } from "@/lib/api";
import { authClient } from "@/lib/auth-client";
import { date } from "@/lib/format";
import { changePasswordSchema, profileSchema } from "@/lib/schemas";
import type { User } from "@/lib/types";
import { Facts, PageHeader, Panel } from "./page-header";

export function ProfilePage() {
  const { data, error, refetch } = useQuery({ queryKey: ["me"], queryFn: () => api<User>("/me") });
  if (error) return <ErrorState error={error} onRetry={() => refetch()} />;
  if (!data) return <PageSkeleton />;
  return (
    <>
      <PageHeader title="Profile" />
      <div className="grid items-start gap-6 xl:grid-cols-2">
        <DetailsForm user={data} />
        <div className="flex flex-col gap-6">
          <Panel title="Account">
            <Facts items={[["Email", data.email], ["Account type", data.role[0].toUpperCase() + data.role.slice(1)], ["Member since", date(data.createdAt)]]} />
          </Panel>
          <PasswordForm />
        </div>
      </div>
    </>
  );
}

function DetailsForm({ user }: { user: User }) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [image, setImage] = useState(user.image ?? "");
  const [uploading, setUploading] = useState(false);
  const { register, handleSubmit, setError, formState: { errors } } = useForm<z.infer<typeof profileSchema>>({
    resolver: zodResolver(profileSchema),
    defaultValues: { name: user.name, phone: user.phone ?? "", address: user.address ?? "" },
  });
  const save = useMutation({
    mutationFn: (values: z.infer<typeof profileSchema>) =>
      // Only send the image when it changed. A Google photo is not one of our uploads.
      api<User>("/me", { method: "PATCH", body: { ...values, ...(image !== (user.image ?? "") && { image: image || null }) } }),
    onSuccess: (updated) => {
      queryClient.setQueryData(["me"], updated);
      toast.success("Profile saved.");
      router.refresh();
    },
    onError: (error) => {
      if (error instanceof ApiError) for (const [field, message] of Object.entries(error.errors ?? {})) setError(field as "name", { message });
    },
  });
  return (
    <Panel title="Your details">
      <form className="flex flex-col gap-5" noValidate onSubmit={handleSubmit((v) => save.mutate(v))}>
        <ImageUpload kind="profiles" label="Profile photo" optional value={image} onChange={setImage} onBusyChange={setUploading} />
        <TextField label="Full name" autoComplete="name" error={errors.name?.message} {...register("name")} />
        <TextField label="Phone number" type="tel" autoComplete="tel" error={errors.phone?.message} {...register("phone")} />
        <TextArea label="Address" optional autoComplete="street-address" error={errors.address?.message} {...register("address")} />
        <SubmitButton busy={save.isPending} disabled={uploading} className="self-start btn-primary">Save profile</SubmitButton>
      </form>
    </Panel>
  );
}

function PasswordForm() {
  const router = useRouter();
  const accounts = useQuery({ queryKey: ["accounts"], queryFn: async () => (await authClient.listAccounts()).data ?? [] });
  const { register, handleSubmit, reset, setError, formState: { errors, isSubmitting } } = useForm<z.infer<typeof changePasswordSchema>>({
    resolver: zodResolver(changePasswordSchema),
    defaultValues: { current: "", password: "", confirm: "" },
  });
  if (!accounts.data?.some((a) => a.providerId === "credential")) return null; // Google-only accounts have no password here
  const submit = handleSubmit(async ({ current, password }) => {
    const { error } = await authClient.changePassword({ currentPassword: current, newPassword: password, revokeOtherSessions: true });
    if (error) return setError("current", { message: error.code === "INVALID_PASSWORD" ? "That is not your current password." : (error.message ?? "Please try again.") });
    reset();
    toast.success("Password changed. Other devices have been logged out.");
    router.refresh();
  });
  return (
    <div id="password">
      <Panel title="Change password">
        <form className="flex flex-col gap-5" noValidate onSubmit={submit}>
          <PasswordField label="Current password" autoComplete="current-password" error={errors.current?.message} {...register("current")} />
          <PasswordField label="New password" autoComplete="new-password" hint="8 or more characters, with upper and lower case letters and a number." error={errors.password?.message} {...register("password")} />
          <PasswordField label="Confirm new password" autoComplete="new-password" error={errors.confirm?.message} {...register("confirm")} />
          <SubmitButton busy={isSubmitting} className="self-start btn-primary">Change password</SubmitButton>
        </form>
      </Panel>
    </div>
  );
}
