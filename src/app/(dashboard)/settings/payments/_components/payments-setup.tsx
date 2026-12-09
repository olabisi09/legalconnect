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
import { FormSelect } from "@/components/forms/form-select";
import { ConfirmDialog } from "@/app/(dashboard)/billing/_components/invoice-dialogs";
import {
  useCancelSettlementChange,
  useDownloadKycDocument,
  useKycDocumentTypes,
  useMerchant,
  useRemoveKycDocument,
  useSaveBusinessInfo,
  useSubmitMerchant,
  useUpdateSettlement,
  useUploadKycDocument,
} from "@/hooks/features/use-merchant";
import { normalizeApiError } from "@/lib/error";
import { formatDateString } from "@/lib/formatter";
import { useAuthStore } from "@/store/auth-store";
import type {
  FirmMerchantAction,
  KycDocument,
  KycDocumentType,
  Merchant,
} from "@/types/merchant";
import { accountOf, DocumentRow, MerchantStatusBadge } from "./merchant-parts";

const BUSINESS_TYPES = [
  { value: "LAW_FIRM", label: "Law firm (partnership)" },
  { value: "SOLE_PRACTITIONER", label: "Sole practitioner" },
  { value: "LIMITED_COMPANY", label: "Limited company" },
  { value: "OTHER", label: "Other" },
];

const MAX_FILE = 10 * 1024 * 1024;

/** Statuses in which the firm is still filling in (or fixing) its application. */
const DRAFT = new Set(["PENDING", "UNDER_REVIEW", "REJECTED"]);

const hasPayoutAccount = (m: Merchant) =>
  Boolean(m.settlementBankName && m.settlementAccountNumber && m.settlementAccountName);
const FILE_TYPES = ["application/pdf", "image/jpeg", "image/png"];

function Section({
  step,
  title,
  description,
  children,
}: {
  step: string;
  title: string;
  description: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <section className="grid gap-6 border-b border-border py-6 last:border-b-0 md:grid-cols-[240px_1fr]">
      <div>
        <p className="font-plexmono text-[10px] uppercase tracking-[0.14em] text-muted-foreground">
          {step}
        </p>
        <h2 className="mt-1 font-newsreader text-lg font-medium">{title}</h2>
        <div className="mt-1 text-[13px] text-muted-foreground">{description}</div>
      </div>
      <div>{children}</div>
    </section>
  );
}

function statusMessage(m: Merchant | null) {
  switch (m?.merchantStatus) {
    case "KYC_REQUIRED":
      return "Your application is with LegalConnect for review. Your super admins will get an email when it's decided.";
    case "REJECTED":
      return "LegalConnect sent your application back. Fix what's asked below and submit it again.";
    case "APPROVED":
      return "Approved. LegalConnect is now setting up your payments with Credo; you'll get an email when test payments are on.";
    case "SANDBOX":
      return "Test payments are on: clients can pay with Credo's test cards and no real money moves. LegalConnect turns on live payments next.";
    case "PRODUCTION":
      return "Live. Clients can pay invoices online, and the money goes to your payout account.";
    default:
      return "Fill in your firm's details, upload the documents and add the account payments should go to, then submit for review.";
  }
}

// ---------------- Business details ----------------

const businessSchema = z.object({
  businessName: z.string().trim().min(1, "Required").max(255),
  businessRegistrationNumber: z.string().trim().min(1, "Required").max(100),
  businessType: z.string().min(1, "Required"),
  businessAddressLine1: z.string().trim().min(1, "Required").max(255),
  businessAddressLine2: z.string().trim().max(255),
  businessCity: z.string().trim().min(1, "Required").max(100),
  businessState: z.string().trim().min(1, "Required").max(100),
  businessPostalCode: z.string().trim().max(20),
  businessCountry: z
    .string()
    .trim()
    .regex(/^[A-Za-z]{2}$/, "Use a 2-letter country code, e.g. NG"),
  contactEmail: z.union([z.literal(""), z.string().trim().email("Enter a valid email")]),
  contactPhone: z.string().trim().max(50),
});
type BusinessValues = z.infer<typeof businessSchema>;

const toBusiness = (m: Merchant | null | undefined): BusinessValues => ({
  businessName: m?.businessName ?? "",
  businessRegistrationNumber: m?.businessRegistrationNumber ?? "",
  businessType: m?.businessType ?? "",
  businessAddressLine1: m?.businessAddressLine1 ?? "",
  businessAddressLine2: m?.businessAddressLine2 ?? "",
  businessCity: m?.businessCity ?? "",
  businessState: m?.businessState ?? "",
  businessPostalCode: m?.businessPostalCode ?? "",
  businessCountry: m?.businessCountry ?? "NG",
  contactEmail: m?.contactEmail ?? "",
  contactPhone: m?.contactPhone ?? "",
});

const opt = (v: string) => (v.trim() ? v.trim() : undefined);

function BusinessForm({
  orgId,
  merchant,
  canEdit,
}: {
  orgId: string;
  merchant: Merchant | null;
  canEdit: boolean;
}) {
  const save = useSaveBusinessInfo();
  const form = useForm<BusinessValues>({
    resolver: zodResolver(businessSchema),
    defaultValues: toBusiness(merchant),
  });

  useEffect(() => {
    form.reset(toBusiness(merchant));
  }, [merchant, form]);

  const onSubmit = async (v: BusinessValues) => {
    await save.mutateAsync({
      orgId,
      businessName: v.businessName.trim(),
      businessRegistrationNumber: v.businessRegistrationNumber.trim(),
      businessType: v.businessType,
      businessAddressLine1: v.businessAddressLine1.trim(),
      businessAddressLine2: opt(v.businessAddressLine2),
      businessCity: v.businessCity.trim(),
      businessState: v.businessState.trim(),
      businessPostalCode: opt(v.businessPostalCode),
      businessCountry: v.businessCountry.trim().toUpperCase(),
      contactEmail: opt(v.contactEmail),
      contactPhone: opt(v.contactPhone),
    });
    toast.success("Business details saved");
  };

  return (
    <FormProvider {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)}>
        <fieldset disabled={!canEdit} className="grid gap-4 sm:grid-cols-2">
          <FormInput name="businessName" label="Registered business name" />
          <FormInput name="businessRegistrationNumber" label="CAC registration number" />
          <FormSelect name="businessType" label="Business type" placeholder="Choose one" options={BUSINESS_TYPES} />
          <FormInput name="contactEmail" label="Contact email" type="email" />
          <FormInput name="businessAddressLine1" label="Address" />
          <FormInput name="businessAddressLine2" label="Address line 2 (optional)" />
          <FormInput name="businessCity" label="City" />
          <FormInput name="businessState" label="State" />
          <FormInput name="businessPostalCode" label="Postal code (optional)" />
          <FormInput name="businessCountry" label="Country code" maxLength={2} />
          <FormInput name="contactPhone" label="Contact phone (optional)" />
          {canEdit ? (
            <div className="flex items-end justify-end sm:col-span-2">
              <AppButton type="submit" loading={save.isPending} loadingText="Saving…">
                {merchant ? "Save details" : "Save and start application"}
              </AppButton>
            </div>
          ) : null}
        </fieldset>
      </form>
    </FormProvider>
  );
}

// ---------------- Documents ----------------

function UploadButton({
  orgId,
  type,
}: {
  orgId: string;
  type: KycDocumentType;
}) {
  const upload = useUploadKycDocument();
  const input = useRef<HTMLInputElement>(null);

  const pick = async (file: File | undefined) => {
    if (!file) return;
    if (!FILE_TYPES.includes(file.type)) {
      toast.error("Upload a PDF, JPEG or PNG file.");
      return;
    }
    if (file.size > MAX_FILE) {
      toast.error("The file must be 10 MB or smaller.");
      return;
    }
    await upload.mutateAsync({ orgId, documentType: type, file });
    toast.success(`${file.name} uploaded`);
  };

  return (
    <>
      <input
        ref={input}
        type="file"
        accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png"
        className="hidden"
        onChange={(e) => {
          void pick(e.target.files?.[0]);
          e.target.value = "";
        }}
      />
      <AppButton
        type="button"
        variant="outline"
        size="sm"
        loading={upload.isPending}
        loadingText="Uploading…"
        onClick={() => input.current?.click()}
      >
        <RiUploadLine />
        Upload
      </AppButton>
    </>
  );
}

function Documents({
  orgId,
  merchant,
  can,
}: {
  orgId: string;
  merchant: Merchant;
  can: (a: FirmMerchantAction) => boolean;
}) {
  const { data: types } = useKycDocumentTypes(orgId);
  const download = useDownloadKycDocument();
  const remove = useRemoveKycDocument();
  const [toRemove, setToRemove] = useState<KycDocument | null>(null);
  const missing = new Set(merchant.missingKycDocuments ?? []);

  return (
    <div className="space-y-4">
      {(types ?? []).map((t) => {
        const docs = merchant.kycDocuments.filter((d) => d.documentType === t.documentType);
        return (
          <div key={t.documentType} className="space-y-2">
            <div className="flex items-center justify-between gap-3">
              <p className="text-[13px] font-medium">
                {t.label}{" "}
                <span className="font-normal text-muted-foreground">
                  {t.required ? (missing.has(t.documentType) ? "· required, missing" : "· required") : "· optional"}
                </span>
              </p>
              {can("UPLOAD_KYC_DOCUMENT") ? (
                <UploadButton orgId={orgId} type={t.documentType} />
              ) : null}
            </div>
            {docs.map((d) => (
              <DocumentRow
                key={d.id}
                doc={d}
                downloading={download.isPending}
                onDownload={() => download.mutate({ orgId, id: d.id })}
                extra={
                  can("DELETE_KYC_DOCUMENT") ? (
                    <Button
                      type="button"
                      variant="outline"
                      size="xs"
                      className="text-destructive hover:text-destructive"
                      onClick={() => setToRemove(d)}
                    >
                      <RiDeleteBinLine />
                      Remove
                    </Button>
                  ) : null
                }
              />
            ))}
          </div>
        );
      })}
      <ConfirmDialog
        open={toRemove !== null}
        onOpenChange={(o) => !o && setToRemove(null)}
        title="Remove this document?"
        description={toRemove ? `${toRemove.fileName} will be removed from your application.` : ""}
        confirmLabel="Remove"
        pendingLabel="Removing…"
        isPending={remove.isPending}
        danger
        onConfirm={async () => {
          if (toRemove) await remove.mutateAsync({ orgId, id: toRemove.id });
        }}
      />
    </div>
  );
}

// ---------------- Payout account ----------------

const payoutSchema = z.object({
  settlementBankName: z.string().trim().min(1, "Required").max(255),
  settlementAccountNumber: z
    .string()
    .trim()
    .regex(/^\d{10}$/, "A 10-digit NUBAN account number"),
  settlementAccountName: z.string().trim().min(1, "Required").max(255),
  settlementBankCode: z.string().trim().max(50),
});
type PayoutValues = z.infer<typeof payoutSchema>;

const toPayout = (m: Merchant | null): PayoutValues => ({
  settlementBankName: m?.settlementBankName ?? "",
  settlementAccountNumber: m?.settlementAccountNumber ?? "",
  settlementAccountName: m?.settlementAccountName ?? "",
  settlementBankCode: m?.settlementBankCode ?? "",
});

function PayoutForm({
  orgId,
  merchant,
  can,
}: {
  orgId: string;
  merchant: Merchant;
  can: (a: FirmMerchantAction) => boolean;
}) {
  const update = useUpdateSettlement();
  const cancel = useCancelSettlementChange();
  const [cancelOpen, setCancelOpen] = useState(false);
  const canEdit = can("UPDATE_SETTLEMENT");
  const form = useForm<PayoutValues>({
    resolver: zodResolver(payoutSchema),
    defaultValues: toPayout(merchant),
  });
  useEffect(() => {
    form.reset(toPayout(merchant));
  }, [merchant, form]);

  const change = merchant.latestSettlementChange;
  const pending = change?.status === "PENDING" ? change : null;

  const onSubmit = async (v: PayoutValues) => {
    await update.mutateAsync({
      orgId,
      settlementBankName: v.settlementBankName.trim(),
      settlementAccountNumber: v.settlementAccountNumber.trim(),
      settlementAccountName: v.settlementAccountName.trim(),
      settlementBankCode: opt(v.settlementBankCode),
    });
    toast.success(
      merchant.settlementChangesRequireApproval
        ? "Change sent to LegalConnect for approval"
        : "Payout account saved",
    );
  };

  return (
    <div className="space-y-4">
      {pending ? (
        <div className="rounded-[3px] border border-amber-200 bg-amber-50 px-4 py-3 text-[13px] text-amber-900">
          <p className="font-medium">Change waiting for LegalConnect</p>
          <p className="mt-1">
            New account: {accountOf(pending)}. Requested {formatDateString(pending.requestedAt)}.
            Payments keep going to the current account until it&apos;s approved.
          </p>
          {can("CANCEL_SETTLEMENT_CHANGE") ? (
            <Button
              type="button"
              variant="outline"
              size="xs"
              className="mt-2"
              onClick={() => setCancelOpen(true)}
            >
              Withdraw change
            </Button>
          ) : null}
        </div>
      ) : change?.status === "REJECTED" ? (
        <div className="rounded-[3px] border border-lc-stamp/30 bg-lc-stamp/5 px-4 py-3 text-[13px]">
          <p className="font-medium">Your last account change was turned down</p>
          {change.decisionReason ? <p className="mt-1">{change.decisionReason}</p> : null}
        </div>
      ) : null}

      <FormProvider {...form}>
        <form onSubmit={form.handleSubmit(onSubmit)}>
          <fieldset disabled={!canEdit || Boolean(pending)} className="grid gap-4 sm:grid-cols-2">
            <FormInput name="settlementAccountName" label="Account name" />
            <FormInput name="settlementAccountNumber" label="Account number" inputMode="numeric" maxLength={10} />
            <FormInput name="settlementBankName" label="Bank" />
            <FormInput name="settlementBankCode" label="Bank code (optional)" />
            {canEdit && !pending ? (
              <div className="flex items-end justify-between gap-3 sm:col-span-2">
                <p className="text-xs text-muted-foreground">
                  {merchant.settlementChangesRequireApproval
                    ? "Changing it now goes to LegalConnect to approve first."
                    : "Check the account name matches the bank's records exactly."}
                </p>
                <AppButton type="submit" loading={update.isPending} loadingText="Saving…">
                  {merchant.settlementChangesRequireApproval ? "Request change" : "Save account"}
                </AppButton>
              </div>
            ) : null}
          </fieldset>
        </form>
      </FormProvider>

      <ConfirmDialog
        open={cancelOpen}
        onOpenChange={setCancelOpen}
        title="Withdraw the account change?"
        description="Payments keep going to your current account."
        confirmLabel="Withdraw"
        pendingLabel="Withdrawing…"
        isPending={cancel.isPending}
        onConfirm={() => cancel.mutateAsync(orgId)}
      />
    </div>
  );
}

// ---------------- Page ----------------

export function PaymentsSetup() {
  const user = useAuthStore((s) => s.user);
  const orgId = user?.orgId ?? null;
  const { data: merchant, isLoading, error } = useMerchant(orgId);
  const submit = useSubmitMerchant();

  if (!orgId) return null;
  if (isLoading) return <p className="text-sm text-muted-foreground">Loading payments setup…</p>;
  if (error) {
    return <p className="text-sm text-destructive">{normalizeApiError(error).message}</p>;
  }

  const m = merchant ?? null;
  const actions = new Set(m?.availableActions ?? []);
  const can = (a: FirmMerchantAction) => actions.has(a);
  const isSuperAdmin = user?.role === "SUPER_ADMIN";
  // With no application yet, only the super admin can start one.
  const canEditBusiness = m ? can("UPDATE_BUSINESS_INFO") : isSuperAdmin;
  const readOnly = !isSuperAdmin;

  const onSubmit = async () => {
    // A refusal (e.g. KYC_DOCUMENTS_MISSING) is shown by the app-wide error toast.
    await submit.mutateAsync(orgId);
    toast.success("Application submitted for review");
  };

  return (
    <div>
      <p className="font-plexmono text-[11px] font-semibold uppercase tracking-[0.14em] text-primary">
        Firm
      </p>
      <h1 className="mt-2 font-newsreader text-[28px] font-medium text-foreground">
        Payments setup
      </h1>
      <p className="mt-1.5 max-w-xl text-sm text-muted-foreground">
        Set your firm up once so clients can pay invoices and fund their client account online.
        Payments go straight to your firm&apos;s bank account through Credo; LegalConnect never holds the money.
      </p>

      <div className="mt-6 rounded-[3px] border border-border px-5 py-4">
        <div className="flex flex-wrap items-center gap-3">
          {m ? (
            <MerchantStatusBadge status={m.merchantStatus} label={m.statusLabel} />
          ) : (
            <MerchantStatusBadge status="PENDING" label="Application not started" />
          )}
          {m?.kycSubmittedAt ? (
            <span className="text-xs text-muted-foreground">
              Submitted {formatDateString(m.kycSubmittedAt)}
            </span>
          ) : null}
          {m?.sandboxActivatedAt ? (
            <span className="text-xs text-muted-foreground">
              · Test payments since {formatDateString(m.sandboxActivatedAt)}
            </span>
          ) : null}
          {m?.productionActivatedAt ? (
            <span className="text-xs text-muted-foreground">
              · Live since {formatDateString(m.productionActivatedAt)}
            </span>
          ) : null}
        </div>
        <p className="mt-2 text-[13px] text-muted-foreground">{statusMessage(m)}</p>
        {m?.merchantStatus === "REJECTED" && m.rejectionReason ? (
          <p className="mt-3 rounded-[3px] bg-lc-stamp/8 px-3 py-2 text-[13px]">
            <span className="font-medium">What to fix: </span>
            {m.rejectionReason}
          </p>
        ) : null}
        {readOnly ? (
          <p className="mt-3 text-xs text-muted-foreground">
            Only your firm&apos;s super admin can change these details.
          </p>
        ) : null}
      </div>

      <Section
        step="Step 1"
        title="Business details"
        description="As registered with the Corporate Affairs Commission."
      >
        <BusinessForm orgId={orgId} merchant={m} canEdit={canEditBusiness} />
      </Section>

      <Section
        step="Step 2"
        title="Documents"
        description="PDF, JPEG or PNG, up to 10 MB each. LegalConnect checks them before payments are turned on."
      >
        {m ? (
          <Documents orgId={orgId} merchant={m} can={can} />
        ) : (
          <p className="text-[13px] text-muted-foreground">Save your business details first.</p>
        )}
      </Section>

      <Section
        step="Step 3"
        title="Payout account"
        description="The firm's operating account, where invoice payments land. Client-account (trust) money goes to your trust bank account, set up under Trust accounting."
      >
        {m ? (
          <PayoutForm orgId={orgId} merchant={m} can={can} />
        ) : (
          <p className="text-[13px] text-muted-foreground">Save your business details first.</p>
        )}
      </Section>

      {m && isSuperAdmin && DRAFT.has(m.merchantStatus) ? (
        <div className="mt-2 flex flex-col items-end gap-2 border-t border-border pt-6">
          {/* The backend lists SUBMIT_FOR_REVIEW only once everything is in; say what's left. */}
          {!can("SUBMIT_FOR_REVIEW") ? (
            <ul className="text-right text-xs text-muted-foreground">
              {m.missingKycDocuments.length ? (
                <li>
                  Still needed: {m.missingKycDocuments.length} required document
                  {m.missingKycDocuments.length === 1 ? "" : "s"}
                </li>
              ) : null}
              {!hasPayoutAccount(m) ? <li>Still needed: the payout account</li> : null}
            </ul>
          ) : null}
          <AppButton
            type="button"
            loading={submit.isPending}
            loadingText="Submitting…"
            disabled={!can("SUBMIT_FOR_REVIEW")}
            onClick={onSubmit}
          >
            {m.merchantStatus === "REJECTED" ? "Submit again" : "Submit for review"}
          </AppButton>
        </div>
      ) : null}
    </div>
  );
}
