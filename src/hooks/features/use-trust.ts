import { trustAPI } from "@/lib/api";
import type {
  TrustApprovalParams,
  TrustFundingParams,
  TrustHoldParams,
  TrustLedgerParams,
  TrustTransactionParams,
} from "@/types/trust";
import {
  QueryClient,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";

/** Every trust query key starts with this, so one change can refresh all of them. */
const TRUST = "trust";

/** Billing queries a fee transfer (or its reversal) changes. */
const BILLING_KEYS = [
  "invoices",
  "case-invoices",
  "invoice-details",
  "invoice-history",
  "invoice-payments",
  "invoice-summary",
];

/**
 * Money moving in one place changes balances, holds, approvals, the cash book and the
 * summary everywhere, and a fee transfer also moves an invoice, so refresh all of it.
 */
const invalidateTrust = (queryClient: QueryClient) => {
  queryClient.invalidateQueries({ queryKey: [TRUST] });
  BILLING_KEYS.forEach((key) =>
    queryClient.invalidateQueries({ queryKey: [key] }),
  );
};

const useTrustMutation = <TVariables, TResult>(
  mutationFn: (variables: TVariables) => Promise<TResult>,
) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn,
    onSuccess: () => invalidateTrust(queryClient),
  });
};

// availableActions depend on live state, so don't keep stale buttons around.
const LIVE = { staleTime: 0 };

// ─── Reads ─────────────────────────────────────────────────────────────────

export const useTrustAccounts = () =>
  useQuery({
    queryKey: [TRUST, "accounts"],
    queryFn: trustAPI.getAccounts,
    ...LIVE,
  });

export const useTrustSummary = (caseId?: string) =>
  useQuery({
    queryKey: [TRUST, "summary", caseId ?? "firm"],
    queryFn: () => trustAPI.getSummary(caseId),
    ...LIVE,
  });

export const useTrustRules = (accountId?: string) =>
  useQuery({
    queryKey: [TRUST, "rules", accountId],
    queryFn: () => trustAPI.getRules(accountId),
    enabled: !!accountId,
  });

export const useTrustCollection = (accountId: string, enabled = true) =>
  useQuery({
    queryKey: [TRUST, "collection", accountId],
    queryFn: () => trustAPI.getCollection(accountId),
    enabled: !!accountId && enabled,
    retry: false,
  });

export const useTrustLedgers = (params?: TrustLedgerParams, enabled = true) =>
  useQuery({
    queryKey: [TRUST, "ledgers", params],
    queryFn: () => trustAPI.getLedgers(params),
    enabled,
    ...LIVE,
  });

export const useTrustLedger = (id: string) =>
  useQuery({
    queryKey: [TRUST, "ledger", id],
    queryFn: () => trustAPI.getLedger(id),
    enabled: !!id,
    ...LIVE,
  });

export const useTrustTransactions = (
  params: TrustTransactionParams & { subledgerId: string },
) =>
  useQuery({
    queryKey: [TRUST, "transactions", params],
    queryFn: () => trustAPI.getTransactions(params),
    enabled: !!params.subledgerId,
    ...LIVE,
  });

export const useTrustCashBook = (
  params: TrustTransactionParams & { accountId: string },
) =>
  useQuery({
    queryKey: [TRUST, "cash-book", params],
    queryFn: () => trustAPI.getCashBook(params),
    enabled: !!params.accountId,
    ...LIVE,
  });

export const useTrustHolds = (params?: TrustHoldParams, enabled = true) =>
  useQuery({
    queryKey: [TRUST, "holds", params],
    queryFn: () => trustAPI.getHolds(params),
    enabled,
    ...LIVE,
  });

export const useTrustFundingRequests = (
  params?: TrustFundingParams,
  enabled = true,
) =>
  useQuery({
    queryKey: [TRUST, "funding", params],
    queryFn: () => trustAPI.getFundingRequests(params),
    enabled,
    ...LIVE,
  });

export const useTrustApprovals = (
  params?: TrustApprovalParams,
  enabled = true,
) =>
  useQuery({
    queryKey: [TRUST, "approvals", params],
    queryFn: () => trustAPI.getApprovals(params),
    enabled,
    ...LIVE,
  });

export const useTrustReconciliations = (params: {
  accountId: string;
  page?: number;
  size?: number;
}) =>
  useQuery({
    queryKey: [TRUST, "reconciliations", params],
    queryFn: () => trustAPI.getReconciliations(params),
    enabled: !!params.accountId,
    ...LIVE,
  });

export const useTrustReconciliation = (id: string) =>
  useQuery({
    queryKey: [TRUST, "reconciliation", id],
    queryFn: () => trustAPI.getReconciliation(id),
    enabled: !!id,
    ...LIVE,
  });

export const useTrustSettings = (enabled = true) =>
  useQuery({
    queryKey: [TRUST, "settings"],
    queryFn: trustAPI.getSettings,
    enabled,
  });

export const useTrustInTransit = (params: { accountId: string; asOf?: string }) =>
  useQuery({
    queryKey: [TRUST, "in-transit", params],
    queryFn: () => trustAPI.getInTransit(params),
    enabled: !!params.accountId,
    ...LIVE,
  });

// ─── Changes ───────────────────────────────────────────────────────────────

export const useCreateTrustAccount = () =>
  useTrustMutation(trustAPI.createAccount);
export const useUpdateTrustAccount = () =>
  useTrustMutation(trustAPI.updateAccount);
export const useCloseTrustAccount = () =>
  useTrustMutation(trustAPI.closeAccount);
export const useRequestTrustCollection = () =>
  useTrustMutation(trustAPI.requestCollection);
export const useStopTrustCollection = () =>
  useTrustMutation(trustAPI.stopCollection);

export const useCreateTrustLedger = () =>
  useTrustMutation(trustAPI.createLedger);
export const useCloseTrustLedger = () => useTrustMutation(trustAPI.closeLedger);
export const useDownloadTrustStatement = () =>
  useMutation({ mutationFn: trustAPI.downloadStatement });

export const useRecordTrustTransaction = () =>
  useTrustMutation(trustAPI.recordTransaction);
export const usePayInvoiceFromTrust = () =>
  useTrustMutation(trustAPI.payInvoice);
export const useTrustTransfer = () => useTrustMutation(trustAPI.transfer);
export const useReverseTrustTransaction = () =>
  useTrustMutation(trustAPI.reverse);

export const usePlaceTrustHold = () => useTrustMutation(trustAPI.placeHold);
export const useRequestHoldRelease = () =>
  useTrustMutation(trustAPI.requestHoldRelease);
export const useApproveHoldRelease = () =>
  useTrustMutation(trustAPI.approveHoldRelease);
export const useRejectHoldRelease = () =>
  useTrustMutation(trustAPI.rejectHoldRelease);

export const useRequestTrustFunding = () =>
  useTrustMutation(trustAPI.requestFunding);
export const useCancelTrustFunding = () =>
  useTrustMutation(trustAPI.cancelFunding);
export const useResendFundingNotice = () =>
  useTrustMutation(trustAPI.resendFundingNotice);

export const useApproveTrustPayment = () =>
  useTrustMutation(trustAPI.approvePayment);
export const useRejectTrustPayment = () =>
  useTrustMutation(trustAPI.rejectPayment);
export const useCancelTrustPayment = () =>
  useTrustMutation(trustAPI.cancelPayment);

export const useReconcileTrustAccount = () =>
  useTrustMutation(trustAPI.reconcile);
export const useSignOffReconciliation = () =>
  useTrustMutation(trustAPI.signOff);
export const useSaveTrustSettings = () =>
  useTrustMutation(trustAPI.saveSettings);
