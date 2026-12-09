"use client";

import { useEffect, useMemo, useRef } from "react";
import { FormProvider, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { toast } from "sonner";
import { RiDeleteBinLine, RiUploadLine } from "@remixicon/react";
import { AppButton } from "@/components/app-button";
import { Button } from "@/components/ui/button";
import { FormInput } from "@/components/forms/form-input";
import { FormSelect } from "@/components/forms/form-select";
import { FormTextarea } from "@/components/forms/form-textarea";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  useLawyerProfile,
  useMyProfile,
  useRemovePhoto,
  useSaveLawyerProfile,
  useUpdateProfile,
  useUploadPhoto,
} from "@/hooks/features/use-settings";
import { useAuthStore } from "@/store/auth-store";
import type { LawyerProfile, MyProfile } from "@/types/settings";
import { formatWhen, SettingsSection } from "./settings-ui";

const LOCALES = [
  { value: "en-NG", label: "English (Nigeria)" },
  { value: "en-GB", label: "English (UK)" },
  { value: "en-US", label: "English (US)" },
  { value: "fr-FR", label: "French" },
];

function timeZones() {
  try {
    return Intl.supportedValuesOf("timeZone");
  } catch {
    return ["Africa/Lagos", "Europe/London", "UTC"];
  }
}

// ---------------- Photo ----------------

function Photo({ profile }: { profile: MyProfile }) {
  const upload = useUploadPhoto();
  const remove = useRemovePhoto();
  const input = useRef<HTMLInputElement>(null);
  // photoPath is relative to /api/v1, so the app's proxy serves it. It carries its own ?v= version,
  // so a new photo gets a new address.
  const src = profile.photoPath ? `/api/proxy${profile.photoPath}` : null;
  const initials = `${profile.firstName?.[0] ?? ""}${profile.lastName?.[0] ?? ""}`;

  const pick = async (file: File | undefined) => {
    if (!file) return;
    if (!["image/jpeg", "image/png"].includes(file.type)) {
      toast.error("Use a JPEG or PNG image.");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      toast.error("The photo must be 5 MB or smaller.");
      return;
    }
    await upload.mutateAsync({ userId: profile.id, file });
    toast.success("Photo updated");
  };

  return (
    <div className="flex items-center gap-4">
      <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-full bg-secondary font-newsreader text-lg">
        {src ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={src} alt="Your photo" className="h-full w-full object-cover" />
        ) : (
          initials
        )}
      </div>
      <input
        ref={input}
        type="file"
        accept="image/jpeg,image/png"
        className="hidden"
        onChange={(e) => {
          void pick(e.target.files?.[0]);
          e.target.value = "";
        }}
      />
      <div className="flex gap-2">
        <AppButton
          type="button"
          variant="outline"
          size="sm"
          loading={upload.isPending}
          loadingText="Uploading…"
          onClick={() => input.current?.click()}
        >
          <RiUploadLine />
          {src ? "Change photo" : "Add photo"}
        </AppButton>
        {src ? (
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={remove.isPending}
            onClick={async () => {
              await remove.mutateAsync(profile.id);
              toast.success("Photo removed");
            }}
          >
            <RiDeleteBinLine />
            Remove
          </Button>
        ) : null}
      </div>
      <p className="text-xs text-muted-foreground">JPEG or PNG, up to 5 MB.</p>
    </div>
  );
}

// ---------------- Personal details ----------------

const profileSchema = z.object({
  firstName: z.string().trim().min(1, "Required").max(100),
  lastName: z.string().trim().min(1, "Required").max(100),
  phone: z.string().trim().max(50),
  jobTitle: z.string().trim().max(100),
  timezone: z.string(),
  locale: z.string(),
});
type ProfileValues = z.infer<typeof profileSchema>;

const toValues = (p: MyProfile | undefined): ProfileValues => ({
  firstName: p?.firstName ?? "",
  lastName: p?.lastName ?? "",
  phone: p?.phone ?? "",
  jobTitle: p?.jobTitle ?? "",
  timezone: p?.timezone ?? "",
  locale: p?.locale ?? "",
});

function PersonalDetails({ profile }: { profile: MyProfile }) {
  const update = useUpdateProfile();
  const user = useAuthStore((s) => s.user);
  const setUser = useAuthStore((s) => s.setUser);
  const zones = useMemo(() => timeZones().map((z) => ({ value: z, label: z.replace(/_/g, " ") })), []);
  const form = useForm<ProfileValues>({
    resolver: zodResolver(profileSchema),
    defaultValues: toValues(profile),
  });
  useEffect(() => {
    form.reset(toValues(profile));
  }, [profile, form]);

  const onSubmit = async (v: ProfileValues) => {
    const saved = await update.mutateAsync({ userId: profile.id, ...v });
    if (user) setUser({ ...user, firstName: saved.firstName, lastName: saved.lastName });
    toast.success("Profile saved");
  };

  return (
    <FormProvider {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="grid gap-4 sm:grid-cols-2">
        <FormInput name="firstName" label="First name" />
        <FormInput name="lastName" label="Last name" />
        <div className="space-y-1">
          <Label htmlFor="email">Email</Label>
          <Input id="email" value={profile.email} readOnly className="opacity-80" />
          <p className="text-xs text-muted-foreground">Ask a firm admin to change it.</p>
        </div>
        <FormInput name="phone" label="Phone" type="tel" />
        <FormInput name="jobTitle" label="Job title" placeholder="e.g. Senior Associate" />
        <FormSelect name="timezone" label="Time zone" placeholder="Choose a time zone" options={zones} />
        <FormSelect name="locale" label="Language and region" placeholder="Choose one" options={LOCALES} />
        <div className="flex items-end justify-end sm:col-span-2">
          <AppButton type="submit" loading={update.isPending} loadingText="Saving…">
            Save profile
          </AppButton>
        </div>
      </form>
    </FormProvider>
  );
}

// ---------------- Lawyer profile ----------------

const lawyerSchema = z.object({
  barNumber: z.string().trim().max(100),
  jurisdiction: z.string().trim().max(100),
  practiceAreas: z.string().trim().max(500),
  yearsOfExperience: z
    .string()
    .trim()
    .refine((v) => v === "" || (/^\d+$/.test(v) && Number(v) <= 80), "A whole number of years"),
  location: z.string().trim().max(255),
  bio: z.string().trim().max(2000),
});
type LawyerValues = z.infer<typeof lawyerSchema>;

const toLawyer = (p: LawyerProfile | null | undefined): LawyerValues => ({
  barNumber: p?.barNumber ?? "",
  jurisdiction: p?.jurisdiction ?? "",
  practiceAreas: p?.practiceAreas ?? "",
  yearsOfExperience: p?.yearsOfExperience ? String(p.yearsOfExperience) : "",
  location: p?.location ?? "",
  bio: p?.bio ?? "",
});

function LawyerDetails({ userId }: { userId: string }) {
  const { data } = useLawyerProfile(userId);
  const save = useSaveLawyerProfile();
  const form = useForm<LawyerValues>({
    resolver: zodResolver(lawyerSchema),
    defaultValues: toLawyer(data),
  });
  useEffect(() => {
    form.reset(toLawyer(data));
  }, [data, form]);

  const onSubmit = async (v: LawyerValues) => {
    await save.mutateAsync({
      userId,
      barNumber: v.barNumber,
      jurisdiction: v.jurisdiction,
      practiceAreas: v.practiceAreas,
      yearsOfExperience: v.yearsOfExperience ? Number(v.yearsOfExperience) : undefined,
      location: v.location,
      bio: v.bio,
    });
    toast.success("Professional profile saved");
  };

  return (
    <FormProvider {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="grid gap-4 sm:grid-cols-2">
        <FormInput name="barNumber" label="Bar number" />
        <FormInput name="jurisdiction" label="Called to the bar in" placeholder="e.g. Nigeria" />
        <FormInput name="practiceAreas" label="Practice areas" placeholder="Litigation, Property" />
        <FormInput name="yearsOfExperience" label="Years of practice" inputMode="numeric" />
        <FormInput name="location" label="Office location" />
        <div className="sm:col-span-2">
          <FormTextarea name="bio" label="Short biography" />
        </div>
        <div className="flex justify-end sm:col-span-2">
          <AppButton type="submit" loading={save.isPending} loadingText="Saving…">
            Save professional profile
          </AppButton>
        </div>
      </form>
    </FormProvider>
  );
}

export function AccountTab() {
  const user = useAuthStore((s) => s.user);
  const { data: profile, isLoading } = useMyProfile(user?.id);

  if (isLoading || !profile) {
    return <p className="py-6 text-sm text-muted-foreground">Loading your profile…</p>;
  }

  return (
    <div>
      <SettingsSection title="Photo" description="Shown to your colleagues across the firm.">
        <Photo profile={profile} />
      </SettingsSection>
      <SettingsSection
        title="Personal details"
        description={`Signed in as ${profile.role.replaceAll("_", " ").toLowerCase()}. Last sign-in ${formatWhen(profile.lastLoginAt)}.`}
      >
        <PersonalDetails profile={profile} />
      </SettingsSection>
      {profile.role === "LAWYER" ? (
        <SettingsSection
          title="Professional profile"
          description="Used inside the firm, e.g. on case teams. Not a public listing."
        >
          <LawyerDetails userId={profile.id} />
        </SettingsSection>
      ) : null}
    </div>
  );
}
