import { conflictAPI } from "@/lib/api";
import type { ConflictStatus } from "@/types/conflict";
import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";

export const useConflictChecks = (
  params: { search?: string; status?: ConflictStatus; page?: number; size?: number },
  enabled = true,
) =>
  useQuery({
    queryKey: ["conflict-checks", params],
    queryFn: () => conflictAPI.list(params),
    placeholderData: keepPreviousData,
    enabled,
  });

export const useConflictCheck = (id: string | null) =>
  useQuery({
    queryKey: ["conflict-check", id],
    queryFn: () => conflictAPI.get(id!),
    enabled: !!id,
  });

const useConflictMutation = <T, R>(mutationFn: (vars: T) => Promise<R>) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn,
    onError: () => {},
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["conflict-checks"] });
      queryClient.invalidateQueries({ queryKey: ["conflict-check"] });
    },
  });
};

export const useRunConflictCheck = () => useConflictMutation(conflictAPI.run);
export const useOverrideConflict = () => useConflictMutation(conflictAPI.override);
