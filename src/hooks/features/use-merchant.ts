import { merchantAPI, platformAPI } from "@/lib/api";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

const MERCHANT_KEY = "merchant";
const PLATFORM_KEY = "platform-merchants";

// ---- The firm's own application ----

export const useMerchant = (orgId: string | null | undefined) =>
  useQuery({
    queryKey: [MERCHANT_KEY, orgId],
    queryFn: () => merchantAPI.get(orgId!),
    enabled: Boolean(orgId),
  });

export const useKycDocumentTypes = (orgId: string | null | undefined) =>
  useQuery({
    queryKey: [MERCHANT_KEY, orgId, "document-types"],
    queryFn: () => merchantAPI.documentTypes(orgId!),
    enabled: Boolean(orgId),
    staleTime: Infinity,
  });

const useMerchantMutation = <T,>(fn: (vars: T) => Promise<unknown>) => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: fn,
    onSuccess: () => qc.invalidateQueries({ queryKey: [MERCHANT_KEY] }),
  });
};

export const useSaveBusinessInfo = () => useMerchantMutation(merchantAPI.saveBusinessInfo);
export const useUploadKycDocument = () => useMerchantMutation(merchantAPI.uploadDocument);
export const useRemoveKycDocument = () => useMerchantMutation(merchantAPI.removeDocument);
export const useSubmitMerchant = () => useMerchantMutation(merchantAPI.submit);
export const useUpdateSettlement = () => useMerchantMutation(merchantAPI.updateSettlement);
export const useCancelSettlementChange = () =>
  useMerchantMutation(merchantAPI.cancelSettlementChange);
export const useDownloadKycDocument = () =>
  useMutation({ mutationFn: merchantAPI.downloadDocument });

// ---- Platform review ----

export const usePlatformMerchants = (params: { status?: string; page?: number; size?: number }) =>
  useQuery({
    queryKey: [PLATFORM_KEY, "list", params],
    queryFn: () => platformAPI.merchants(params),
  });

export const usePlatformMerchant = (orgId: string | null | undefined) =>
  useQuery({
    queryKey: [PLATFORM_KEY, "one", orgId],
    queryFn: () => platformAPI.merchant(orgId!),
    enabled: Boolean(orgId),
  });

export const useSettlementChanges = (params: { status?: string; page?: number; size?: number }) =>
  useQuery({
    queryKey: [PLATFORM_KEY, "settlement-changes", params],
    queryFn: () => platformAPI.settlementChanges(params),
  });

export const useTrustCollectionRequests = () =>
  useQuery({
    queryKey: [PLATFORM_KEY, "trust-collection"],
    queryFn: platformAPI.trustCollectionRequests,
  });

const usePlatformMutation = <T,>(fn: (vars: T) => Promise<unknown>) => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: fn,
    onSuccess: () => qc.invalidateQueries({ queryKey: [PLATFORM_KEY] }),
  });
};

export const useApproveMerchant = () => usePlatformMutation(platformAPI.approve);
export const useRejectMerchant = () => usePlatformMutation(platformAPI.reject);
export const useRecordSettlementRef = () => usePlatformMutation(platformAPI.recordSettlementRef);
export const useActivateSandbox = () => usePlatformMutation(platformAPI.activateSandbox);
export const usePromoteProduction = () => usePlatformMutation(platformAPI.promoteProduction);
export const useApproveSettlementChange = () =>
  usePlatformMutation(platformAPI.approveSettlementChange);
export const useRejectSettlementChange = () =>
  usePlatformMutation(platformAPI.rejectSettlementChange);
export const useActivateTrustCollection = () =>
  usePlatformMutation(platformAPI.activateTrustCollection);
export const usePlatformDownloadKyc = () =>
  useMutation({ mutationFn: platformAPI.downloadDocument });
