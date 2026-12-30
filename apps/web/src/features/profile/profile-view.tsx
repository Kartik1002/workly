"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { z } from "zod";

import { FormField } from "@/components/shared/fields";
import { PageHeader, Panel } from "@/components/shared/page";
import { ErrorState, LoadingRows } from "@/components/shared/states";
import { UserAvatar } from "@/components/shared/user-avatar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useCurrentUser, useUpdateProfile } from "@/hooks/use-session";
import { formatDate } from "@/lib/dates";
import { parseSkills } from "@/lib/skills";
import { ROLE_LABELS } from "@/lib/task-meta";
import type { User } from "@/types/user";

const profileFormSchema = z.object({
  name: z.string().trim().min(2, "Enter your full name"),
  jobTitle: z.string().trim().min(2, "Enter your job title"),
  location: z.string().trim(),
  bio: z.string().trim().max(300, "Use 300 characters or fewer"),
  skills: z.string(),
});

type ProfileFormValues = z.infer<typeof profileFormSchema>;

function toFormValues(user: User): ProfileFormValues {
  return { name: user.name, jobTitle: user.jobTitle, location: user.location, bio: user.bio, skills: user.skills.join(", ") };
}

function ProfileForm({ user }: { user: User }) {
  const updateProfile = useUpdateProfile();
  const { register, handleSubmit, reset, formState } = useForm<ProfileFormValues>({
    resolver: zodResolver(profileFormSchema),
    defaultValues: toFormValues(user),
  });
  const { errors, isDirty } = formState;
  const onSubmit = handleSubmit((values) => {
    updateProfile.mutate({ ...values, skills: parseSkills(values.skills) }, { onSuccess: (saved) => reset(toFormValues(saved)) });
  });

  return (
    <form onSubmit={(event) => void onSubmit(event)} noValidate className="space-y-4 p-4 pt-1">
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField label="Name" error={errors.name?.message}>{(field) => <Input {...field} {...register("name")} />}</FormField>
        <FormField label="Job title" error={errors.jobTitle?.message}>{(field) => <Input {...field} {...register("jobTitle")} />}</FormField>
        <FormField label="Location">{(field) => <Input {...field} {...register("location")} />}</FormField>
        <FormField label="Skills" hint="Separate skills with commas">{(field) => <Input {...field} {...register("skills")} />}</FormField>
      </div>
      <FormField label="About" error={errors.bio?.message}>{(field) => <Textarea {...field} {...register("bio")} rows={3} />}</FormField>
      <Button type="submit" disabled={!isDirty || updateProfile.isPending}>Save changes</Button>
    </form>
  );
}

export function ProfileView() {
  const { data: user, error, refetch } = useCurrentUser();

  if (!user) return <Panel>{error ? <ErrorState error={error} onRetry={() => void refetch()} /> : <LoadingRows />}</Panel>;

  const facts = [
    ["Email", user.email],
    ["Role", ROLE_LABELS[user.role]],
    ["Department", user.department],
    ["Joined", formatDate(user.joinedAt)],
  ];

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <PageHeader title="Profile" />
      <Panel>
        <div className="flex items-center gap-4 p-4">
          <UserAvatar user={user} size="lg" />
          <div>
            <p className="font-semibold">{user.name}</p>
            <p className="text-sm text-muted-foreground">{user.jobTitle}</p>
          </div>
        </div>
        <dl className="grid gap-4 border-t p-4 text-sm sm:grid-cols-2">
          {facts.map(([label, value]) => (
            <div key={label}>
              <dt className="text-xs text-muted-foreground">{label}</dt>
              <dd className="mt-0.5 break-words">{value}</dd>
            </div>
          ))}
        </dl>
      </Panel>
      <Panel title="Edit profile" description="Your email, role and department are managed by an administrator.">
        <ProfileForm key={user.id} user={user} />
      </Panel>
    </div>
  );
}
