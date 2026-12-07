import {
  billingSettingsAPI,
  creditNoteAPI,
  invoiceAPI,
  writeOffAPI,
} from "@/lib/api";
import {
  CreditNoteParams,
  Invoice,
  InvoiceParams,
  WriteOffParams,
} from "@/types/billing";
import {
  QueryClient,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";

const INVOICES_QUERY_KEY = "invoices";
const CASE_INVOICES_QUERY_KEY = "case-invoices";
const INVOICE_DETAILS_QUERY_KEY = "invoice-details";
const INVOICE_HISTORY_QUERY_KEY = "invoice-history";
const INVOICE_PAYMENTS_QUERY_KEY = "invoice-payments";
const INVOICE_SUMMARY_QUERY_KEY = "invoice-summary";
const UNBILLED_QUERY_KEY = "unbilled-work";
const CREDIT_NOTES_QUERY_KEY = "credit-notes";
const WRITE_OFFS_QUERY_KEY = "write-offs";
const BILLING_PROFILE_QUERY_KEY = "billing-profile";
const CASE_POLICY_QUERY_KEY = "case-billing-policy";

/**
 * Anything that changes an invoice can change lists, totals, history, payments
 * and what's left unbilled on its case, so refresh all of them.
 */
const invalidateInvoiceData = (queryClient: QueryClient, invoice?: Invoice) => {
  [
    INVOICES_QUERY_KEY,
    CASE_INVOICES_QUERY_KEY,
    INVOICE_SUMMARY_QUERY_KEY,
    INVOICE_HISTORY_QUERY_KEY,
    INVOICE_PAYMENTS_QUERY_KEY,
    UNBILLED_QUERY_KEY,
    CREDIT_NOTES_QUERY_KEY,
    WRITE_OFFS_QUERY_KEY,
  ].forEach((key) => queryClient.invalidateQueries({ queryKey: [key] }));

  if (invoice?.availableActions) {
    // Draft edits return the updated invoice with availableActions, so use it directly.
    queryClient.setQueryData([INVOICE_DETAILS_QUERY_KEY, invoice.id], invoice);
  } else if (invoice) {
    // Lifecycle actions (approve, send, pay…) return the invoice without availableActions;
    // refetch so the drawer's buttons match the new state.
    queryClient.invalidateQueries({
      queryKey: [INVOICE_DETAILS_QUERY_KEY, invoice.id],
    });
  } else {
    queryClient.invalidateQueries({ queryKey: [INVOICE_DETAILS_QUERY_KEY] });
  }
};

/** Shared shape for every mutation that returns the updated invoice. */
const useInvoiceMutation = <TVariables>(
  mutationFn: (variables: TVariables) => Promise<Invoice>,
) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn,
    onSuccess: (invoice) => invalidateInvoiceData(queryClient, invoice),
  });
};

// ─── Invoices: reads ───────────────────────────────────────────────────────

export const useInvoices = (params?: InvoiceParams) => {
  return useQuery({
    queryKey: [INVOICES_QUERY_KEY, params],
    queryFn: () => invoiceAPI.getInvoices(params),
  });
};

export const useCaseInvoices = (
  caseId: string,
  params?: { page?: number; size?: number },
) => {
  return useQuery({
    queryKey: [CASE_INVOICES_QUERY_KEY, caseId, params],
    queryFn: () => invoiceAPI.getCaseInvoices({ caseId, ...params }),
    enabled: !!caseId,
  });
};

export const useInvoiceDetails = (invoiceId: string) => {
  return useQuery({
    queryKey: [INVOICE_DETAILS_QUERY_KEY, invoiceId],
    queryFn: () => invoiceAPI.getInvoice(invoiceId),
    enabled: !!invoiceId,
    // availableActions depends on live state; don't show stale buttons.
    staleTime: 0,
  });
};

export const useInvoiceHistory = (invoiceId: string) => {
  return useQuery({
    queryKey: [INVOICE_HISTORY_QUERY_KEY, invoiceId],
    queryFn: () => invoiceAPI.getHistory(invoiceId),
    enabled: !!invoiceId,
  });
};

export const useInvoicePayments = (invoiceId: string) => {
  return useQuery({
    queryKey: [INVOICE_PAYMENTS_QUERY_KEY, invoiceId],
    queryFn: () => invoiceAPI.getPayments(invoiceId),
    enabled: !!invoiceId,
  });
};

export const useInvoiceSummary = (caseId?: string) => {
  return useQuery({
    queryKey: [INVOICE_SUMMARY_QUERY_KEY, caseId ?? "firm"],
    queryFn: () => invoiceAPI.getSummary(caseId),
  });
};

export const useUnbilledWork = (params: {
  caseId: string;
  from?: string;
  to?: string;
}) => {
  return useQuery({
    queryKey: [UNBILLED_QUERY_KEY, params],
    queryFn: () => invoiceAPI.getUnbilled(params),
    enabled: !!params.caseId,
  });
};

// ─── Invoices: changes ─────────────────────────────────────────────────────

export const useGenerateInvoice = () => useInvoiceMutation(invoiceAPI.generate);
export const useUpdateInvoice = () => useInvoiceMutation(invoiceAPI.update);
export const useAddInvoiceLine = () => useInvoiceMutation(invoiceAPI.addLine);
export const useUpdateInvoiceLine = () =>
  useInvoiceMutation(invoiceAPI.updateLine);
export const useRemoveInvoiceLine = () =>
  useInvoiceMutation(invoiceAPI.removeLine);
export const useSubmitInvoiceForReview = () =>
  useInvoiceMutation(invoiceAPI.submitForReview);
export const useApproveInvoice = () => useInvoiceMutation(invoiceAPI.approve);
export const useReturnInvoiceToDraft = () =>
  useInvoiceMutation(invoiceAPI.returnToDraft);
export const useSendInvoice = () => useInvoiceMutation(invoiceAPI.send);
export const useCancelInvoice = () => useInvoiceMutation(invoiceAPI.cancel);
export const useVoidInvoice = () => useInvoiceMutation(invoiceAPI.void);
export const useRecordInvoicePayment = () =>
  useInvoiceMutation(invoiceAPI.recordPayment);
export const useIssueCreditMemo = () =>
  useInvoiceMutation(invoiceAPI.creditMemo);

export const useDownloadInvoicePdf = () =>
  useMutation({ mutationFn: invoiceAPI.downloadPdf });

export const useExportInvoiceLedes = () =>
  useMutation({ mutationFn: invoiceAPI.exportLedes });

// ─── Credit notes ──────────────────────────────────────────────────────────

export const useCreditNotes = (params?: CreditNoteParams) => {
  return useQuery({
    queryKey: [CREDIT_NOTES_QUERY_KEY, params],
    queryFn: () => creditNoteAPI.getCreditNotes(params),
  });
};

/** Credit-note changes affect the invoice they're against, so refresh invoice data too. */
const useCreditNoteMutation = <TVariables, TResult>(
  mutationFn: (variables: TVariables) => Promise<TResult>,
) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn,
    onSuccess: () => invalidateInvoiceData(queryClient),
  });
};

export const useCreateCreditNote = () =>
  useCreditNoteMutation(creditNoteAPI.create);
export const useApproveCreditNote = () =>
  useCreditNoteMutation(creditNoteAPI.approve);
export const useApplyCreditNote = () =>
  useCreditNoteMutation(creditNoteAPI.apply);
export const useVoidCreditNote = () =>
  useCreditNoteMutation(creditNoteAPI.void);
export const useCancelCreditNote = () =>
  useCreditNoteMutation(creditNoteAPI.cancel);

// ─── Write-offs ────────────────────────────────────────────────────────────

export const useWriteOffs = (params?: WriteOffParams, enabled = true) => {
  return useQuery({
    queryKey: [WRITE_OFFS_QUERY_KEY, params],
    queryFn: () => writeOffAPI.getWriteOffs(params),
    enabled,
    // availableActions depends on live state; don't show stale buttons.
    staleTime: 0,
  });
};

/**
 * Every write-off step can change the invoice (applying takes money off it), so refresh
 * write-offs and all invoice data, including the open invoice's detail and actions.
 */
const useWriteOffMutation = <TVariables, TResult>(
  mutationFn: (variables: TVariables) => Promise<TResult>,
) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn,
    onSuccess: () => invalidateInvoiceData(queryClient),
  });
};

export const useCreateWriteOff = () => useWriteOffMutation(writeOffAPI.create);
export const useApproveWriteOff = () => useWriteOffMutation(writeOffAPI.approve);
export const useApplyWriteOff = () => useWriteOffMutation(writeOffAPI.apply);
export const useRejectWriteOff = () => useWriteOffMutation(writeOffAPI.reject);

// ─── Settings: firm billing profile and per-case policy ────────────────────

export const useBillingProfile = () => {
  return useQuery({
    queryKey: [BILLING_PROFILE_QUERY_KEY],
    queryFn: billingSettingsAPI.getProfile,
  });
};

export const useSaveBillingProfile = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: billingSettingsAPI.saveProfile,
    onSuccess: (profile) => {
      queryClient.setQueryData([BILLING_PROFILE_QUERY_KEY], profile);
    },
  });
};

export const useUserRates = (enabled = true) =>
  useQuery({
    queryKey: [BILLING_PROFILE_QUERY_KEY, "user-rates"],
    queryFn: billingSettingsAPI.getUserRates,
    enabled,
  });

export const useSetUserRate = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: billingSettingsAPI.setUserRate,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [BILLING_PROFILE_QUERY_KEY] });
      // A person's rate changes what their unpriced time would bill at.
      queryClient.invalidateQueries({ queryKey: ["work"] });
      queryClient.invalidateQueries({ queryKey: ["unbilled-work"] });
    },
  });
};

export const useCaseBillingPolicy = (caseId: string) => {
  return useQuery({
    queryKey: [CASE_POLICY_QUERY_KEY, caseId],
    queryFn: () => billingSettingsAPI.getCasePolicy(caseId),
    enabled: !!caseId,
  });
};

export const useSaveCaseBillingPolicy = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: billingSettingsAPI.saveCasePolicy,
    onSuccess: (policy) => {
      queryClient.setQueryData([CASE_POLICY_QUERY_KEY, policy.caseId], policy);
      // Pre-bill review and time approval change what can be sent and what's unbilled.
      invalidateInvoiceData(queryClient);
    },
  });
};
