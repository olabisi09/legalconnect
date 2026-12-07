"use client";

import { useEffect, useState } from "react";
import { FormProvider, useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { toast } from "sonner";
import { RiAddLine, RiEditLine } from "@remixicon/react";
import { AppButton } from "@/components/app-button";
import { AppEmpty } from "@/components/app-empty";
import { DataTable } from "@/components/data-table";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { FormInput } from "@/components/forms/form-input";
import { FormSelect } from "@/components/forms/form-select";
import { FormCheckbox } from "@/components/forms/form-checkbox";
import {
  useCaseBillingPolicy,
  useCaseInvoices,
  useSaveCaseBillingPolicy,
} from "@/hooks/features/use-billing";
import { usePermission } from "@/hooks/use-permission";
import { P } from "@/lib/permissions";
import { capitalize } from "@/lib/utils";
import {
  BILLING_FREQUENCIES,
  BILLING_MODELS,
  type BillingFrequency,
  type CaseBillingPolicy,
} from "@/types/billing";
import { caseInvoiceColumns } from "@/app/(dashboard)/billing/_components/billing-columns";
import { GenerateInvoiceDialog } from "@/app/(dashboard)/billing/_components/generate-invoice-dialog";
import { InvoiceDrawer } from "@/app/(dashboard)/billing/_components/invoice-drawer";
import { InvoiceSummary } from "@/app/(dashboard)/billing/_components/invoice-summary";

const label = (v: string) => capitalize(v.toLowerCase().replaceAll("_", " "));

const amountField = z
  .string()
  .trim()
  .refine((v) => v === "" || Number(v) > 0, "Must be above 0");

const policySchema = z
  .object({
    billingModel: z.enum(BILLING_MODELS),
    hourlyRate: amountField,
    fixedFeeAmount: amountField,
    cappedFeeAmount: amountField,
    billingFrequency: z.string(),
    paymentTermsDays: z
      .string()
      .trim()
      .refine(
        (v) =>
          v === "" ||
          (Number.isInteger(Number(v)) && Number(v) >= 1 && Number(v) <= 365),
        "Between 1 and 365 days",
      ),
    requiresTimeApproval: z.boolean(),
    requiresPreBillReview: z.boolean(),
  })
  .refine((v) => v.billingModel !== "FIXED_FEE" || v.fixedFeeAmount !== "", {
    path: ["fixedFeeAmount"],
    message: "Set the fixed fee",
  })
  .refine((v) => v.billingModel !== "CAPPED_FEE" || v.cappedFeeAmount !== "", {
    path: ["cappedFeeAmount"],
    message: "Set the cap",
  });

type PolicyValues = z.infer<typeof policySchema>;

const str = (v: number | string | null | undefined) =>
  v === null || v === undefined ? "" : String(v);

const toValues = (p: CaseBillingPolicy | null | undefined): PolicyValues => ({
  billingModel: p?.billingModel ?? "HOURLY",
  hourlyRate: str(p?.hourlyRate),
  fixedFeeAmount: str(p?.fixedFeeAmount),
  cappedFeeAmount: str(p?.cappedFeeAmount),
  billingFrequency: p?.billingFrequency ?? "",
  paymentTermsDays: str(p?.paymentTermsDays),
  requiresTimeApproval: p?.requiresTimeApproval ?? true,
  requiresPreBillReview: p?.requiresPreBillReview ?? false,
});

const num = (v: string) => (v === "" ? undefined : Number(v));

function PolicyDialog({
  caseId,
  policy,
  open,
  onOpenChange,
}: {
  caseId: string;
  policy: CaseBillingPolicy | null | undefined;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const save = useSaveCaseBillingPolicy();
  const form = useForm<PolicyValues>({
    resolver: zodResolver(policySchema),
    defaultValues: toValues(policy),
  });

  useEffect(() => {
    if (open) form.reset(toValues(policy));
  }, [open, policy, form]);

  const model = useWatch({ control: form.control, name: "billingModel" });

  const onSubmit = async (v: PolicyValues) => {
    await save.mutateAsync({
      caseId,
      billingModel: v.billingModel,
      hourlyRate: num(v.hourlyRate),
      fixedFeeAmount: v.billingModel === "FIXED_FEE" ? num(v.fixedFeeAmount) : undefined,
      cappedFeeAmount:
        v.billingModel === "CAPPED_FEE" ? num(v.cappedFeeAmount) : undefined,
      billingFrequency: (v.billingFrequency || undefined) as
        | BillingFrequency
        | undefined,
      paymentTermsDays: num(v.paymentTermsDays),
      requiresTimeApproval: v.requiresTimeApproval,
      requiresPreBillReview: v.requiresPreBillReview,
    });
    toast.success("Billing policy saved");
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="font-newsreader text-xl font-medium">
            Billing policy
          </DialogTitle>
          <DialogDescription>
            How this case is billed. Anything left empty uses the firm&apos;s
            billing settings.
          </DialogDescription>
        </DialogHeader>
        <FormProvider {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <FormSelect
                name="billingModel"
                label="Billing model"
                options={BILLING_MODELS.map((m) => ({
                  value: m,
                  label: label(m),
                }))}
              />
              <FormSelect
                name="billingFrequency"
                label="Billing frequency"
                placeholder="Not set"
                options={BILLING_FREQUENCIES.map((f) => ({
                  value: f,
                  label: label(f),
                }))}
              />
              <FormInput
                name="hourlyRate"
                label="Hourly rate"
                type="number"
                min={0}
                step="0.01"
                placeholder="Firm default"
              />
              {model === "FIXED_FEE" ? (
                <FormInput
                  name="fixedFeeAmount"
                  label="Fixed fee"
                  type="number"
                  min={0}
                  step="0.01"
                />
              ) : null}
              {model === "CAPPED_FEE" ? (
                <FormInput
                  name="cappedFeeAmount"
                  label="Fee cap"
                  type="number"
                  min={0}
                  step="0.01"
                />
              ) : null}
              <FormInput
                name="paymentTermsDays"
                label="Payment terms (days)"
                type="number"
                min={1}
                max={365}
                placeholder="Firm default"
              />
            </div>
            <div className="grid gap-2">
              <FormCheckbox
                name="requiresTimeApproval"
                label="Time must be approved before it's billed"
              />
              <FormCheckbox
                name="requiresPreBillReview"
                label="Invoices must be reviewed and approved before sending"
              />
            </div>
            <DialogFooter>
              <DialogClose type="button" render={<Button variant="outline" />}>
                Cancel
              </DialogClose>
              <AppButton
                type="submit"
                loading={save.isPending}
                loadingText="Saving..."
              >
                Save policy
              </AppButton>
            </DialogFooter>
          </form>
        </FormProvider>
      </DialogContent>
    </Dialog>
  );
}

function PolicyRow({ label: name, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="font-plexmono text-[10px] uppercase tracking-wide text-muted-foreground">
        {name}
      </p>
      <p className="mt-1 text-[13px] font-medium">{value}</p>
    </div>
  );
}

function PolicyCard({
  policy,
  isLoading,
  unavailable,
  canEdit,
  onEdit,
}: {
  policy: CaseBillingPolicy | null | undefined;
  isLoading: boolean;
  /** The backend refused to show it (403), e.g. not on the case team and not billing staff. */
  unavailable: boolean;
  canEdit: boolean;
  onEdit: () => void;
}) {
  const yesNo = (v: boolean | null | undefined) =>
    v === null || v === undefined ? "—" : v ? "Yes" : "No";
  return (
    <section className="rounded-[3px] border border-border p-4">
      <div className="mb-3 flex items-center justify-between gap-2">
        <p className="font-plexmono text-[10px] uppercase tracking-wide text-muted-foreground">
          Billing policy
        </p>
        {canEdit && !unavailable ? (
          <Button variant="outline" size="sm" onClick={onEdit}>
            <RiEditLine className="mr-1 h-4 w-4" />
            {policy ? "Edit" : "Set policy"}
          </Button>
        ) : null}
      </div>
      {isLoading ? (
        <p className="text-[13px] text-muted-foreground">Loading…</p>
      ) : unavailable ? (
        <p className="text-[13px] text-muted-foreground">
          You can&apos;t see this case&apos;s billing policy.
        </p>
      ) : !policy ? (
        <p className="text-[13px] text-muted-foreground">
          No policy of its own. This case is billed hourly on the firm&apos;s
          billing settings.
        </p>
      ) : (
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
          <PolicyRow label="Model" value={label(policy.billingModel)} />
          <PolicyRow
            label="Rate / fee"
            value={
              policy.billingModel === "FIXED_FEE"
                ? str(policy.fixedFeeAmount) || "—"
                : policy.billingModel === "CAPPED_FEE"
                  ? `Cap ${str(policy.cappedFeeAmount) || "—"}`
                  : str(policy.hourlyRate)
                    ? `${policy.hourlyRate}/h`
                    : "Firm default"
            }
          />
          <PolicyRow
            label="Frequency"
            value={policy.billingFrequency ? label(policy.billingFrequency) : "—"}
          />
          <PolicyRow
            label="Terms"
            value={
              policy.paymentTermsDays
                ? `${policy.paymentTermsDays} days`
                : "Firm default"
            }
          />
          <PolicyRow
            label="Time approval"
            value={yesNo(policy.requiresTimeApproval)}
          />
          <PolicyRow
            label="Pre-bill review"
            value={yesNo(policy.requiresPreBillReview)}
          />
        </div>
      )}
    </section>
  );
}

export function CaseBilling({ caseId }: { caseId: string }) {
  const [pageNumber, setPageNumber] = useState(0);
  const [pageSize, setPageSize] = useState(20);
  const [generateOpen, setGenerateOpen] = useState(false);
  const [policyOpen, setPolicyOpen] = useState(false);
  const [selectedInvoiceId, setSelectedInvoiceId] = useState<string | null>(
    null,
  );
  const { has } = usePermission();

  const { data, isLoading } = useCaseInvoices(caseId, {
    page: pageNumber,
    size: pageSize,
  });
  const {
    data: policy,
    isLoading: policyLoading,
    isError: policyUnavailable,
  } = useCaseBillingPolicy(caseId);

  const canGenerate = has(P.BILLING_CREATE);

  return (
    <div className="grid gap-4">
      <InvoiceSummary caseId={caseId} />

      <PolicyCard
        policy={policy}
        isLoading={policyLoading}
        unavailable={policyUnavailable}
        // The backend lets the case team (case write) or the firm's billing staff save it.
        canEdit={has(P.BILLING_WRITE) || has(P.CASE_WRITE)}
        onEdit={() => setPolicyOpen(true)}
      />

      <div className="flex justify-end">
        {canGenerate ? (
          <Button size="sm" variant="outline" onClick={() => setGenerateOpen(true)}>
            <RiAddLine />
            Generate invoice
          </Button>
        ) : null}
      </div>

      <DataTable
        data={data?.data ?? []}
        columns={caseInvoiceColumns}
        loading={isLoading}
        isRowClickable
        onRowClick={(row) => setSelectedInvoiceId(row.id)}
        emptyComponent={
          <AppEmpty
            title="No invoices"
            description="Nothing has been billed on this case yet."
          >
            {canGenerate ? (
              <Button onClick={() => setGenerateOpen(true)}>
                <RiAddLine />
                Generate invoice
              </Button>
            ) : null}
          </AppEmpty>
        }
        pagination={{
          pageNumber,
          pageSize,
          onPageChange: setPageNumber,
          onPageSizeChange: setPageSize,
          totalItems: data?.pagination?.total ?? 0,
        }}
      />

      <GenerateInvoiceDialog
        open={generateOpen}
        onOpenChange={setGenerateOpen}
        defaultCaseId={caseId}
        lockCase
        onCreated={setSelectedInvoiceId}
      />
      <PolicyDialog
        caseId={caseId}
        policy={policy}
        open={policyOpen}
        onOpenChange={setPolicyOpen}
      />
      <InvoiceDrawer
        invoiceId={selectedInvoiceId}
        showCaseLink={false}
        onOpenChange={(open) => {
          if (!open) setSelectedInvoiceId(null);
        }}
      />
    </div>
  );
}
