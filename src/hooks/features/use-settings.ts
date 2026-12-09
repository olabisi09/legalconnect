import { accountAPI, firmSettingsAPI } from "@/lib/api";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

const ACCOUNT = "account";
const FIRM = "firm-settings";

const useInvalidating = <T, R>(key: string, fn: (vars: T) => Promise<R>) => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: fn,
    onSuccess: () => qc.invalidateQueries({ queryKey: [key] }),
  });
};

// ---- My account ----

export const useMyProfile = (userId: string | undefined) =>
  useQuery({
    queryKey: [ACCOUNT, "profile", userId],
    queryFn: () => accountAPI.profile(userId!),
    enabled: Boolean(userId),
  });

export const useLawyerProfile = (userId: string | undefined) =>
  useQuery({
    queryKey: [ACCOUNT, "lawyer", userId],
    // A lawyer who hasn't filled it in yet gets 404: treat as empty.
    queryFn: () => accountAPI.lawyerProfile(userId!).catch(() => null),
    enabled: Boolean(userId),
  });

export const useUpdateProfile = () => useInvalidating(ACCOUNT, accountAPI.updateProfile);
export const useUploadPhoto = () => useInvalidating(ACCOUNT, accountAPI.uploadPhoto);
export const useRemovePhoto = () => useInvalidating(ACCOUNT, accountAPI.removePhoto);
export const useSaveLawyerProfile = () =>
  useInvalidating(ACCOUNT, accountAPI.saveLawyerProfile);

/** Password, two-factor and session changes report their own errors inline. */
const useQuietInvalidating = <T, R>(fn: (vars: T) => Promise<R>) => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: fn,
    onSuccess: () => qc.invalidateQueries({ queryKey: [ACCOUNT] }),
    onError: () => {},
  });
};

export const useChangePassword = () => useQuietInvalidating(accountAPI.changePassword);

export const useMfaStatus = () =>
  useQuery({ queryKey: [ACCOUNT, "mfa"], queryFn: accountAPI.mfaStatus });
export const useMfaEnroll = () => useQuietInvalidating(accountAPI.mfaEnroll);
export const useMfaVerify = () => useQuietInvalidating(accountAPI.mfaVerify);
export const useMfaDisable = () => useQuietInvalidating(accountAPI.mfaDisable);
export const useRegenerateBackupCodes = () =>
  useQuietInvalidating(accountAPI.regenerateBackupCodes);

export const useSessions = () =>
  useQuery({ queryKey: [ACCOUNT, "sessions"], queryFn: accountAPI.sessions });
export const useSignOutSession = () => useInvalidating(ACCOUNT, accountAPI.signOutSession);
export const useSignOutOthers = () => useInvalidating(ACCOUNT, accountAPI.signOutOthers);

// ---- Firm ----

export const useRoles = (enabled = true) =>
  useQuery({
    queryKey: [FIRM, "roles"],
    queryFn: firmSettingsAPI.roles,
    enabled,
    staleTime: 10 * 60 * 1000,
  });

export const useSubscription = (orgId: string | null | undefined) =>
  useQuery({
    queryKey: [FIRM, "subscription", orgId],
    queryFn: () => firmSettingsAPI.subscription(orgId!),
    enabled: Boolean(orgId),
  });

export const useResendInvitation = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: firmSettingsAPI.resendInvitation,
    onSuccess: () => qc.invalidateQueries({ queryKey: ["team-members"] }),
  });
};

export const useResetMfa = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: firmSettingsAPI.resetMfa,
    onSuccess: () => qc.invalidateQueries({ queryKey: ["team-members"] }),
  });
};

export const useApiKeys = (orgId: string | null | undefined) =>
  useQuery({
    queryKey: [FIRM, "api-keys", orgId],
    queryFn: () => firmSettingsAPI.apiKeys(orgId!),
    enabled: Boolean(orgId),
  });
export const useGenerateApiKey = () => useInvalidating(FIRM, firmSettingsAPI.generateApiKey);
export const useRotateApiKey = () => useInvalidating(FIRM, firmSettingsAPI.rotateApiKey);
export const useRevokeApiKey = () => useInvalidating(FIRM, firmSettingsAPI.revokeApiKey);
