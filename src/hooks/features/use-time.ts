import { documentAPI, expenseAPI, timeAPI } from "@/lib/api";
import type { WorkParams } from "@/types/time";
import {
  QueryClient,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";

/** Every time and expense query key starts with this, so one change can refresh all of them. */
const WORK = "work";

/**
 * Logged, approved or sent-back time and expenses change summaries, approval queues and
 * what's unbilled on the case (which "Generate invoice" previews), so refresh all of them.
 */
const invalidateWork = (queryClient: QueryClient) => {
  queryClient.invalidateQueries({ queryKey: [WORK] });
  queryClient.invalidateQueries({ queryKey: ["unbilled-work"] });
};

const useWorkMutation = <TVariables, TResult>(
  mutationFn: (variables: TVariables) => Promise<TResult>,
) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn,
    onSuccess: () => invalidateWork(queryClient),
  });
};

// availableActions depend on live state, so don't keep stale buttons around.
const LIVE = { staleTime: 0 };

// ─── Time ──────────────────────────────────────────────────────────────────

export const useMyTime = (params?: WorkParams, enabled = true) =>
  useQuery({
    queryKey: [WORK, "time", "mine", params],
    queryFn: () => timeAPI.getMine(params),
    enabled,
    ...LIVE,
  });

export const useTimeAwaitingApproval = (params?: WorkParams, enabled = true) =>
  useQuery({
    queryKey: [WORK, "time", "awaiting", params],
    queryFn: () => timeAPI.getAwaitingApproval(params),
    enabled,
    ...LIVE,
  });

export const useCaseTime = (params: WorkParams & { caseId: string }) =>
  useQuery({
    queryKey: [WORK, "time", "case", params],
    queryFn: () => timeAPI.getCaseEntries(params),
    enabled: !!params.caseId,
    ...LIVE,
  });

export const useTimeSummary = (params?: {
  from?: string;
  to?: string;
  userId?: string;
}) =>
  useQuery({
    queryKey: [WORK, "time", "summary", params],
    queryFn: () => timeAPI.getSummary(params),
    ...LIVE,
  });

export const useLogTime = () => useWorkMutation(timeAPI.create);
export const useUpdateTime = () => useWorkMutation(timeAPI.update);
export const useDeleteTime = () => useWorkMutation(timeAPI.remove);
export const useSubmitTime = () => useWorkMutation(timeAPI.submit);
export const useApproveTime = () => useWorkMutation(timeAPI.approve);
export const useRejectTime = () => useWorkMutation(timeAPI.reject);

export const useAllTime = (params?: WorkParams, enabled = true) =>
  useQuery({
    queryKey: [WORK, "time", "all", params],
    queryFn: () => timeAPI.getAll(params),
    enabled,
    ...LIVE,
  });

export const useTimeByUser = (params?: { from?: string; to?: string }) =>
  useQuery({
    queryKey: [WORK, "time", "by-user", params],
    queryFn: () => timeAPI.getByUser(params),
    ...LIVE,
  });

// ─── Expenses ──────────────────────────────────────────────────────────────

export const useMyExpenses = (params?: WorkParams, enabled = true) =>
  useQuery({
    queryKey: [WORK, "expenses", "mine", params],
    queryFn: () => expenseAPI.getMine(params),
    enabled,
    ...LIVE,
  });

export const useAllExpenses = (params?: WorkParams, enabled = true) =>
  useQuery({
    queryKey: [WORK, "expenses", "all", params],
    queryFn: () => expenseAPI.getAll(params),
    enabled,
    ...LIVE,
  });

export const useExpensesAwaitingApproval = (
  params?: WorkParams,
  enabled = true,
) =>
  useQuery({
    queryKey: [WORK, "expenses", "awaiting", params],
    queryFn: () => expenseAPI.getAwaitingApproval(params),
    enabled,
    ...LIVE,
  });

export const useCaseExpenses = (params: WorkParams & { caseId: string }) =>
  useQuery({
    queryKey: [WORK, "expenses", "case", params],
    queryFn: () => expenseAPI.getCaseExpenses(params),
    enabled: !!params.caseId,
    ...LIVE,
  });

export const useAddExpense = () => useWorkMutation(expenseAPI.create);
export const useUpdateExpense = () => useWorkMutation(expenseAPI.update);
export const useDeleteExpense = () => useWorkMutation(expenseAPI.remove);
export const useSubmitExpense = () => useWorkMutation(expenseAPI.submit);
export const useApproveExpense = () => useWorkMutation(expenseAPI.approve);
export const useRejectExpense = () => useWorkMutation(expenseAPI.reject);
export const useAttachReceipt = () => useWorkMutation(expenseAPI.attachReceipt);
export const useRemoveReceipt = () => useWorkMutation(expenseAPI.removeReceipt);

/** Receipts are stored as documents, so they download through the documents API. */
export const useDownloadReceipt = () =>
  useMutation({ mutationFn: documentAPI.downloadDocument });
