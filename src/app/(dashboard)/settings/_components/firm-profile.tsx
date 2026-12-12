"use client";

import { useEffect, useRef, useState } from "react";
import { FormProvider, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { toast } from "sonner";
import { RiDeleteBinLine, RiUploadLine } from "@remixicon/react";
import { AppButton } from "@/components/app-button";
import { Button } from "@/components/ui/button";
import { FormInput } from "@/components/forms/form-input";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import {
  useFirmSecurity,
  usePasswordPolicy,
  useRemoveLogo,
  useUpdateFirm,
  useUpdateFirmSecurity,
  useUpdatePasswordPolicy,
  useUploadLogo,
} from "@/hooks/features/use-settings";
import { useOrgProfile } from "@/hooks/features/use-orgs";
import { normalizeApiError } from "@/lib/error";
import {
  ReminderScheduleEditor,
  reminderScheduleProblem,
  sortReminderSchedule,
} from "@/components/reminder-schedule";
import type { ReminderOffset } from "@/types/hearing";
import type { OrganizationDetail, PasswordPolicy } from "@/types/organization";
import { Notice, SettingsSection } from "./settings-ui";

// ---------------- Logo ----------------

function Logo({ org }: { org: OrganizationDetail }) {
  const upload = useUploadLogo();
  const remove = useRemoveLogo();
  const input = useRef<HTMLInputElement>(null);

  const pick = async (file: File | undefined) => {
    if (!file) return;
    if (!["image/png", "image/jpeg"].includes(file.type)) {
      toast.error("Use a PNG or JPEG image.");
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      toast.error("The logo must be 2 MB or smaller.");
      return;
    }
    await upload.mutateAsync({ orgId: org.id, file });
    toast.success("Logo updated");
  };

  return (
    <div className="flex flex-wrap items-center gap-4">
      <div className="flex h-16 w-40 items-center justify-center overflow-hidden rounded-[3px] border border-border bg-white">
        {org.logoUrl ? (
          // The logo is public (it goes on emails), so it loads straight from the backend.
          // eslint-disable-next-line @next/next/no-img-element
          <img src={org.logoUrl} alt={`${org.name} logo`} className="max-h-full max-w-full object-contain p-1.5" />
        ) : (
          <span className="text-xs text-muted-foreground">No logo</span>
        )}
      </div>
      <input
        ref={input}
        type="file"
        accept="image/png,image/jpeg"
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
          {org.logoUrl ? "Change logo" : "Add logo"}
        </AppButton>
        {org.logoUrl ? (
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={remove.isPending}
            onClick={async () => {
              await remove.mutateAsync(org.id);
              toast.success("Logo removed");
            }}
          >
            <RiDeleteBinLine />
            Remove
          </Button>
        ) : null}
      </div>
      <p className="w-full text-xs text-muted-foreground">
        PNG or JPEG, up to 2 MB. A wide logo on a plain background works best.
      </p>
    </div>
  );
}

// ---------------- Details ----------------

const optionalEmail = z.union([z.literal(""), z.string().trim().email("Enter a valid email")]);
const firmSchema = z.object({
  name: z.string().trim().min(2, "At least 2 characters").max(200),
  primaryEmail: optionalEmail,
  primaryPhone: z.string().trim().max(50),
  billingEmail: optionalEmail,
  addressLine1: z.string().trim().max(255),
  addressLine2: z.string().trim().max(255),
  city: z.string().trim().max(100),
  state: z.string().trim().max(100),
  postalCode: z.string().trim().max(20),
  country: z.string().trim().refine((v) => v === "" || /^[A-Za-z]{2}$/.test(v), "Use a 2-letter code, e.g. NG"),
  website: z.string().trim().max(255),
});
type FirmValues = z.infer<typeof firmSchema>;

const toValues = (o: OrganizationDetail): FirmValues => ({
  name: o.name ?? "",
  primaryEmail: o.primaryEmail ?? "",
  primaryPhone: o.primaryPhone ?? "",
  billingEmail: o.billingEmail ?? "",
  addressLine1: o.addressLine1 ?? "",
  addressLine2: o.addressLine2 ?? "",
  city: o.city ?? "",
  state: o.state ?? "",
  postalCode: o.postalCode ?? "",
  country: o.country ?? "",
  website: o.website ?? "",
});

function FirmDetailsForm({ org }: { org: OrganizationDetail }) {
  const update = useUpdateFirm();
  const form = useForm<FirmValues>({ resolver: zodResolver(firmSchema), defaultValues: toValues(org) });
  useEffect(() => {
    form.reset(toValues(org));
  }, [org, form]);

  const onSubmit = async (v: FirmValues) => {
    await update.mutateAsync({ orgId: org.id, ...v, country: v.country.toUpperCase() });
    toast.success("Firm details saved");
  };

  return (
    <FormProvider {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="grid gap-4 sm:grid-cols-2">
        <FormInput name="name" label="Firm name" />
        <FormInput name="website" label="Website" placeholder="example.com" />
        <FormInput name="primaryEmail" label="Main email" type="email" />
        <FormInput name="primaryPhone" label="Main phone" type="tel" />
        <FormInput name="billingEmail" label="Billing email" type="email" />
        <div className="hidden sm:block" />
        <FormInput name="addressLine1" label="Address" />
        <FormInput name="addressLine2" label="Address line 2" />
        <FormInput name="city" label="City" />
        <FormInput name="state" label="State" />
        <FormInput name="postalCode" label="Postal code" />
        <FormInput name="country" label="Country code" maxLength={2} placeholder="NG" />
        <div className="flex justify-end sm:col-span-2">
          <AppButton type="submit" loading={update.isPending} loadingText="Saving…">
            Save firm details
          </AppButton>
        </div>
      </form>
    </FormProvider>
  );
}

// ---------------- Security switches ----------------

type SwitchKey =
  | "mfaRequired"
  | "mfaBackupCodesAllowed"
  | "ethicalWallRequiresApproval"
  | "requireConflictCheck";

const SWITCHES: { key: SwitchKey; title: string; text: string }[] = [
  {
    key: "mfaRequired",
    title: "Require two-factor sign-in for all staff",
    text: "Staff without it are taken to set it up the next time they sign in, and can't turn it off.",
  },
  {
    key: "mfaBackupCodesAllowed",
    title: "Allow backup codes",
    text: "Staff get one-time codes for when they don't have their phone. While off, existing codes don't work.",
  },
  {
    key: "ethicalWallRequiresApproval",
    title: "A second admin must approve lifting an ethical wall",
    text: "Needs at least two firm admins.",
  },
  {
    key: "requireConflictCheck",
    title: "Require a conflict check to open a case",
    text: "New cases must be linked to a cleared (or overridden) check from Conflict checks.",
  },
];

function SecuritySwitches({ orgId }: { orgId: string }) {
  const { data } = useFirmSecurity(orgId);
  const update = useUpdateFirmSecurity();
  const [problem, setProblem] = useState<{ key: string; message: string } | null>(null);
  if (!data) return <p className="text-sm text-muted-foreground">Loading…</p>;

  const toggle = async (key: SwitchKey, value: boolean) => {
    setProblem(null);
    try {
      await update.mutateAsync({ orgId, [key]: value });
      toast.success("Saved");
    } catch (e) {
      const err = normalizeApiError(e);
      setProblem({
        key,
        message:
          key === "mfaRequired" && err.status === 409
            ? "Turn on two-factor for your own account first (Sign-in and security), so you aren't locked out."
            : key === "ethicalWallRequiresApproval" && err.status === 400
              ? "Your firm needs at least two admins for this."
              : err.message,
      });
    }
  };

  return (
    <div className="max-w-xl divide-y divide-border rounded-[3px] border border-border">
      {SWITCHES.map((s) => (
        <div key={s.key} className="flex items-start justify-between gap-4 px-4 py-3">
          <div>
            <p className="text-[13px] font-medium">{s.title}</p>
            <p className="text-xs text-muted-foreground">{s.text}</p>
            {problem?.key === s.key ? <p className="mt-1 text-xs text-destructive">{problem.message}</p> : null}
          </div>
          <Switch
            checked={!!data[s.key]}
            disabled={update.isPending}
            onCheckedChange={(v: boolean) => void toggle(s.key, v)}
            aria-label={s.title}
          />
        </div>
      ))}
    </div>
  );
}

// ---------------- Password policy ----------------

function PasswordPolicyForm() {
  const { data, dataUpdatedAt } = usePasswordPolicy(true);
  if (!data) return <p className="text-sm text-muted-foreground">Loading…</p>;
  // Keyed by fetch time, so the form starts again from what the backend saved.
  return <PasswordPolicyEditor key={dataUpdatedAt} saved={data} />;
}

function PasswordPolicyEditor({ saved }: { saved: PasswordPolicy }) {
  const save = useUpdatePasswordPolicy();
  const [policy, setPolicy] = useState<PasswordPolicy>(saved);
  const [customLockout, setCustomLockout] = useState(saved.maxFailedAttempts != null);

  const num = (key: keyof PasswordPolicy) => (
    <Input
      id={`policy-${key}`}
      inputMode="numeric"
      value={policy[key] == null ? "" : String(policy[key])}
      onChange={(e) => {
        const v = e.target.value.replace(/\D/g, "");
        setPolicy({ ...policy, [key]: v === "" ? null : Number(v) });
      }}
    />
  );
  const rule = (key: "requireUppercase" | "requireLowercase" | "requireNumeric" | "requireSpecial", label: string) => (
    <label className="flex items-center gap-2 text-[13px]">
      <input
        type="checkbox"
        checked={policy[key]}
        onChange={(e) => setPolicy({ ...policy, [key]: e.target.checked })}
      />
      {label}
    </label>
  );

  return (
    <div className="max-w-xl space-y-4">
      <div className="grid gap-4 sm:grid-cols-3">
        <div className="space-y-1">
          <Label htmlFor="policy-minLength">Minimum length</Label>
          {num("minLength")}
        </div>
        <div className="space-y-1">
          <Label htmlFor="policy-historyCount">Can&apos;t reuse the last</Label>
          {num("historyCount")}
          <p className="text-xs text-muted-foreground">passwords (0 = no limit)</p>
        </div>
        <div className="space-y-1">
          <Label htmlFor="policy-expirationDays">Expires after (days)</Label>
          {num("expirationDays")}
          <p className="text-xs text-muted-foreground">0 = never</p>
        </div>
      </div>
      <div className="grid gap-2 sm:grid-cols-2">
        {rule("requireUppercase", "An uppercase letter")}
        {rule("requireLowercase", "A lowercase letter")}
        {rule("requireNumeric", "A number")}
        {rule("requireSpecial", "A symbol")}
      </div>
      <div className="space-y-2">
        <label className="flex items-center gap-2 text-[13px]">
          <input
            type="checkbox"
            checked={customLockout}
            onChange={(e) => {
              setCustomLockout(e.target.checked);
              if (!e.target.checked) setPolicy({ ...policy, maxFailedAttempts: null, lockoutMinutes: null });
              else setPolicy({ ...policy, maxFailedAttempts: policy.maxFailedAttempts ?? 10, lockoutMinutes: policy.lockoutMinutes ?? 15 });
            }}
          />
          Set our own lockout (otherwise LegalConnect&apos;s default applies)
        </label>
        {customLockout ? (
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1">
              <Label htmlFor="policy-maxFailedAttempts">Lock after failed sign-ins</Label>
              {num("maxFailedAttempts")}
            </div>
            <div className="space-y-1">
              <Label htmlFor="policy-lockoutMinutes">Lock for (minutes)</Label>
              {num("lockoutMinutes")}
            </div>
          </div>
        ) : null}
      </div>
      <AppButton
        loading={save.isPending}
        loadingText="Saving…"
        onClick={async () => {
          if (!policy.minLength || policy.minLength < 6 || policy.minLength > 128) {
            toast.error("Minimum length must be between 6 and 128.");
            return;
          }
          await save.mutateAsync({
            ...policy,
            historyCount: policy.historyCount ?? 0,
            expirationDays: policy.expirationDays ?? 0,
          });
          toast.success("Password rules saved. They apply to new passwords.");
        }}
      >
        Save password rules
      </AppButton>
    </div>
  );
}

// ---------------- Client hearing reminders ----------------

function HearingReminders({ orgId }: { orgId: string }) {
  const { data, dataUpdatedAt } = useFirmSecurity(orgId);
  if (!data) return <p className="text-sm text-muted-foreground">Loading…</p>;
  // Keyed so the editor starts again from what the backend saved.
  return (
    <HearingRemindersEditor
      key={dataUpdatedAt}
      orgId={orgId}
      saved={data.clientHearingReminders ?? []}
    />
  );
}

function HearingRemindersEditor({ orgId, saved }: { orgId: string; saved: ReminderOffset[] }) {
  const update = useUpdateFirmSecurity();
  const [schedule, setSchedule] = useState<ReminderOffset[]>(saved);
  const [problem, setProblem] = useState<string | null>(null);
  const changed = JSON.stringify(schedule) !== JSON.stringify(saved);

  const save = async () => {
    const local = reminderScheduleProblem(schedule);
    if (local) return setProblem(local);
    setProblem(null);
    try {
      await update.mutateAsync({ orgId, clientHearingReminders: sortReminderSchedule(schedule) });
      toast.success("Reminder times saved");
    } catch (e) {
      setProblem(normalizeApiError(e).message);
    }
  };

  return (
    <div className="max-w-xl space-y-3">
      <ReminderScheduleEditor value={schedule} onChange={setSchedule} disabled={update.isPending} />
      {problem ? <p className="text-xs text-destructive">{problem}</p> : null}
      <div className="flex items-center gap-2">
        <AppButton size="sm" disabled={!changed} loading={update.isPending} loadingText="Saving…" onClick={save}>
          Save reminder times
        </AppButton>
        {changed ? (
          <Button type="button" variant="ghost" size="sm" onClick={() => setSchedule(saved)}>
            Undo
          </Button>
        ) : null}
      </div>
      <p className="text-xs text-muted-foreground">
        For hearings shown to clients in the portal. Each hearing can have its own times instead. A reminder
        that would fall before the hearing was added is skipped.
      </p>
    </div>
  );
}

// ---------------- Section ----------------

/** For firm admins (ORGANIZATION:USER_INVITE). */
export function FirmProfileSections({ orgId }: { orgId: string }) {
  const { data: org } = useOrgProfile(orgId);
  if (!org) return <p className="py-6 text-sm text-muted-foreground">Loading…</p>;
  return (
    <>
      <SettingsSection title="Logo" description="On invoices, emails to clients and the client portal.">
        <Logo org={org} />
      </SettingsSection>
      <SettingsSection title="Firm details" description="As clients see them on invoices and emails.">
        <FirmDetailsForm org={org} />
      </SettingsSection>
      <SettingsSection title="Sign-in security" description="Rules for everyone on your firm's staff.">
        <div className="space-y-6">
          <SecuritySwitches orgId={orgId} />
          <div>
            <p className="mb-3 text-[13px] font-medium">Password rules</p>
            <PasswordPolicyForm />
          </div>
          <Notice>Changes are recorded in the audit log.</Notice>
        </div>
      </SettingsSection>
      <SettingsSection
        title="Client hearing reminders"
        description="When clients are reminded of their hearings, by email and in the portal."
      >
        <HearingReminders orgId={orgId} />
      </SettingsSection>
    </>
  );
}
