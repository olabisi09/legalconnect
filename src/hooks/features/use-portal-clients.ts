import { portalClientAPI } from "@/lib/api";
import { useAuthStore } from "@/store/auth-store";
import type { ClientListParams } from "@/types/client";
import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";

export const usePortalClients = (params: ClientListParams, enabled = true) => {
  const orgId = useAuthStore((s) => s.user?.orgId);
  return useQuery({
    queryKey: ["portal-clients", params],
    queryFn: () => portalClientAPI.list({ orgId: orgId!, ...params }),
    enabled: !!orgId && enabled,
    placeholderData: keepPreviousData,
  });
};

export const usePortalClient = (id: string | null) => {
  const orgId = useAuthStore((s) => s.user?.orgId);
  return useQuery({
    queryKey: ["portal-client", id],
    queryFn: () => portalClientAPI.get({ orgId: orgId!, id: id! }),
    enabled: !!orgId && !!id,
  });
};

/** Errors show in the dialog or panel, not as a toast. */
const useClientMutation = <T, R>(mutationFn: (vars: T) => Promise<R>) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn,
    onError: () => {},
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["portal-clients"] });
      queryClient.invalidateQueries({ queryKey: ["portal-client"] });
    },
  });
};

export const useInviteClientToCase = () => useClientMutation(portalClientAPI.inviteToCase);
export const useAddClientToCase = () => useClientMutation(portalClientAPI.addToCase);
export const useRemoveClientFromCase = () => useClientMutation(portalClientAPI.removeFromCase);
export const useSetClientRole = () => useClientMutation(portalClientAPI.setRole);
export const useSetClientStatus = () => useClientMutation(portalClientAPI.setStatus);
export const useResendClientInvite = () => useClientMutation(portalClientAPI.resend);
export const useDeactivateClient = () => useClientMutation(portalClientAPI.deactivate);
