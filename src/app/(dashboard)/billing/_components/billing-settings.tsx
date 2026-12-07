"use client";

import { useEffect } from "react";
import { FormProvider, useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { toast } from "sonner";
import { AppButton } from "@/components/app-button";
import { FormInput } from "@/components/forms/form-input";
import { FormSelect } from "@/components/forms/form-select";
import { FormTextarea } from "@/components/forms/form-textarea";
import { FormCheckbox } from "@/components/forms/form-checkbox";
import {
  useBillingProfile,
  useSaveBillingProfile,
} from "@/hooks/features/use-billing";
import { usePermission } from "@/hooks/use-permission";
import { P } from "@/lib/permissions";
import { formatDateTimeString } from "@/lib/formatter";
import type { BillingProfile, BillingProfilePayload } from "@/types/billing";
import { UserRates } from "./user-rates";

/** Text field holding an optional number within [min, max]; empty means "not set". */
const optionalNumber = (
  min: number,
  max: number,
  message: string,
  { integer = false, exclusiveMin = false } = {},
) =>
  z
    .string()
    .trim()
    .refine((v) => {
      if (v === "") return true;
      const n = Number(v);
      if (!Number.isFinite(n) || n > max) return false;
      if (integer && !Number.isInteger(n)) return false;
      return exclusiveMin ? n > min : n >= min;
    }, message);

const settingsSchema = z.object({
  brandName: z.string().trim().max(200, "Up to 200 characters"),
  defaultCurrency: z
    .string()
    .trim()
    .refine((v) => v === "" || /^[A-Za-z]{3}$/.test(v), "Use a 3-letter code, e.g. NGN"),
  paymentTermsDays: optionalNumber(1, 365, "Between 1 and 365 days", {
    integer: true,
  }),
  defaultHourlyRate: optionalNumber(0, Number.MAX_SAFE_INTEGER, "Above 0", {
    exclusiveMin: true,
  }),
  defaultTaxRate: optionalNumber(0, 100, "Between 0 and 100"),
  taxMode: z.enum(["EXCLUSIVE", "INCLUSIVE"]),
  defaultTaxJurisdiction: z.string().trim().max(100, "Up to 100 characters"),
  invoicePrefix: z.string().trim().max(10, "Up to 10 characters"),
  automaticReminders: z.boolean(),
  userRatesEnabled: z.boolean(),
  reminderBeforeDueDays: optionalNumber(0, 365, "Between 0 and 365 days", {
    integer: true,
  }),
  reminderAfterDueDays: optionalNumber(0, 365, "Between 0 and 365 days", {
    integer: true,
  }),
  invoiceFooter: z.string().max(2000, "Up to 2000 characters"),
  invoiceEmailMessage: z.string().max(2000, "Up to 2000 characters"),
});

type SettingsValues = z.infer<typeof settingsSchema>;

const str = (v: string | number | null | undefined) =>
  v === null || v === undefined ? "" : String(v);

const toValues = (p: BillingProfile | null | undefined): SettingsValues => ({
  brandName: str(p?.brandName),
  defaultCurrency: str(p?.defaultCurrency),
  paymentTermsDays: str(p?.paymentTermsDays),
  defaultHourlyRate: str(p?.defaultHourlyRate),
  defaultTaxRate: str(p?.defaultTaxRate),
  taxMode: p?.taxMode ?? "EXCLUSIVE",
  defaultTaxJurisdiction: str(p?.defaultTaxJurisdiction),
  invoicePrefix: str(p?.invoicePrefix),
  automaticReminders: p?.automaticReminders ?? false,
  userRatesEnabled: p?.userRatesEnabled ?? false,
  reminderBeforeDueDays: str(p?.reminderBeforeDueDays),
  reminderAfterDueDays: str(p?.reminderAfterDueDays),
  invoiceFooter: str(p?.invoiceFooter),
  invoiceEmailMessage: str(p?.invoiceEmailMessage),
});

const num = (v: string) => (v === "" ? undefined : Number(v));
const text = (v: string) => (v.trim() === "" ? undefined : v.trim());

const toPayload = (v: SettingsValues): BillingProfilePayload => ({
  brandName: text(v.brandName),
  defaultCurrency: text(v.defaultCurrency)?.toUpperCase(),
  paymentTermsDays: num(v.paymentTermsDays),
  defaultHourlyRate: num(v.defaultHourlyRate),
  defaultTaxRate: num(v.defaultTaxRate),
  taxMode: v.taxMode,
  defaultTaxJurisdiction: text(v.defaultTaxJurisdiction),
  invoicePrefix: text(v.invoicePrefix),
  automaticReminders: v.automaticReminders,
  userRatesEnabled: v.userRatesEnabled,
  reminderBeforeDueDays: num(v.reminderBeforeDueDays),
  reminderAfterDueDays: num(v.reminderAfterDueDays),
  invoiceFooter: text(v.invoiceFooter),
  invoiceEmailMessage: text(v.invoiceEmailMessage),
});

function Section({
  title,
  description,
  children,
}: {
  title: string;
  description: string;
  children: React.ReactNode;
}) {
  return (
    <section className="grid gap-6 border-b border-border py-6 last:border-b-0 md:grid-cols-[240px_1fr]">
      <div>
        <h2 className="font-newsreader text-lg font-medium">{title}</h2>
        <p className="mt-1 text-[13px] text-muted-foreground">{description}</p>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">{children}</div>
    </section>
  );
}

export function BillingSettings() {
  const { data: profile, isLoading } = useBillingProfile();
  const save = useSaveBillingProfile();
  const { has } = usePermission();
  const canEdit = has(P.BILLING_WRITE);

  const form = useForm<SettingsValues>({
    resolver: zodResolver(settingsSchema),
    defaultValues: toValues(null),
  });

  useEffect(() => {
    if (!isLoading) form.reset(toValues(profile));
  }, [profile, isLoading, form]);

  const automaticReminders = useWatch({
    control: form.control,
    name: "automaticReminders",
  });

  const onSubmit = async (values: SettingsValues) => {
    const saved = await save.mutateAsync(toPayload(values));
    form.reset(toValues(saved));
    toast.success("Billing settings saved");
  };

  if (isLoading) {
    return <p className="text-sm text-muted-foreground">Loading settings…</p>;
  }

  return (
    <FormProvider {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)}>
        <fieldset disabled={!canEdit} className="contents">
          {!profile ? (
            <p className="mb-2 rounded-[3px] bg-secondary px-4 py-3 text-[13px] text-muted-foreground">
              Your firm hasn&apos;t set up billing yet. Invoices use the
              platform defaults until you save these settings.
            </p>
          ) : null}

          <Section
            title="Invoices"
            description="How new invoices are numbered and when they fall due. Existing invoices keep their numbers."
          >
            <FormInput
              name="brandName"
              label="Name on invoices"
              placeholder="Defaults to the firm's name"
            />
            <FormInput
              name="invoicePrefix"
              label="Number prefix"
              placeholder="INV"
              maxLength={10}
            />
            <FormInput
              name="defaultCurrency"
              label="Currency"
              placeholder="NGN"
              maxLength={3}
            />
            <FormInput
              name="paymentTermsDays"
              label="Payment terms (days)"
              type="number"
              min={1}
              max={365}
              placeholder="30"
            />
            <FormInput
              name="defaultHourlyRate"
              label="Default hourly rate"
              type="number"
              min={0}
              step="0.01"
              placeholder="Used when time has no rate"
            />
            <div className="sm:col-span-2">
              <FormCheckbox
                name="userRatesEnabled"
                label="Set an hourly rate for each person"
              />
              <p className="mt-1 text-xs text-muted-foreground">
                Time is priced by the entry&apos;s own rate, then the case&apos;s,
                then the person&apos;s, then the firm&apos;s default above.
              </p>
            </div>
          </Section>

          <Section
            title="Tax"
            description="Applied to fee lines on new invoices. Expenses and disbursements are never taxed."
          >
            <FormInput
              name="defaultTaxRate"
              label="Tax rate (%)"
              type="number"
              min={0}
              max={100}
              step="0.01"
              placeholder="7.5"
            />
            <FormSelect
              name="taxMode"
              label="Line amounts"
              options={[
                { value: "EXCLUSIVE", label: "Tax added on top" },
                { value: "INCLUSIVE", label: "Already include tax" },
              ]}
            />
            <FormInput
              name="defaultTaxJurisdiction"
              label="Tax jurisdiction"
              placeholder="e.g. NG-LA"
            />
          </Section>

          <Section
            title="Reminders"
            description="Emails to clients about invoices that are due soon or overdue."
          >
            <div className="sm:col-span-2">
              <FormCheckbox
                name="automaticReminders"
                label="Send reminders automatically"
              />
            </div>
            <FormInput
              name="reminderBeforeDueDays"
              label="Days before due date"
              type="number"
              min={0}
              max={365}
              disabled={!automaticReminders}
            />
            <FormInput
              name="reminderAfterDueDays"
              label="Days after due date"
              type="number"
              min={0}
              max={365}
              disabled={!automaticReminders}
            />
          </Section>

          <Section
            title="Messages"
            description="Text that goes on every invoice and in the email that sends it."
          >
            <div className="sm:col-span-2">
              <FormTextarea
                name="invoiceEmailMessage"
                label="Email message"
                rows={3}
                placeholder="Shown above the pay link in the invoice email"
              />
            </div>
            <div className="sm:col-span-2">
              <FormTextarea
                name="invoiceFooter"
                label="Invoice footer"
                rows={3}
                placeholder="e.g. bank details, registration number"
              />
            </div>
          </Section>
        </fieldset>

        <div className="flex items-center justify-between gap-4 border-t border-border pt-4">
          <p className="text-xs text-muted-foreground">
            {canEdit
              ? profile?.updatedAt
                ? `Last saved ${formatDateTimeString(profile.updatedAt)}`
                : "Not saved yet"
              : "Only firm admins and finance can change billing settings."}
          </p>
          {canEdit ? (
            <AppButton
              type="submit"
              loading={save.isPending}
              loadingText="Saving..."
              disabled={!form.formState.isDirty}
            >
              Save settings
            </AppButton>
          ) : null}
        </div>
      </form>
      {profile?.userRatesEnabled && canEdit ? (
        <UserRates currency={profile.defaultCurrency} />
      ) : null}
    </FormProvider>
  );
}
