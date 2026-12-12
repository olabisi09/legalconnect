import { lookupAPI, proceedingAPI } from "@/lib/api";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

export const PROCEEDING_LOOKUPS = [
  "court",
  "proceedingKind",
  "proceedingRole",
  "proceedingStatus",
  "proceedingOutcome",
];

/** Courts and the labels for proceeding kinds, roles, statuses and outcomes. */
export const useProceedingLookups = (enabled = true) =>
  useQuery({
    queryKey: ["lookups", PROCEEDING_LOOKUPS],
    queryFn: () => lookupAPI.get(PROCEEDING_LOOKUPS),
    enabled,
    staleTime: 60 * 60_000,
  });

export const useProceedings = (caseId: string | undefined) =>
  useQuery({
    queryKey: ["proceedings", caseId],
    queryFn: () => proceedingAPI.list(caseId!),
    enabled: !!caseId,
  });

/** The case header shows the current proceeding, so refresh the case too. */
const useProceedingMutation = <T, R>(mutationFn: (vars: T) => Promise<R>) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn,
    onError: () => {},
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["proceedings"] });
      queryClient.invalidateQueries({ queryKey: ["caseDetails"] });
      queryClient.invalidateQueries({ queryKey: ["lookups"] });
    },
  });
};

export const useAddProceeding = () => useProceedingMutation(proceedingAPI.add);
export const useUpdateProceeding = () => useProceedingMutation(proceedingAPI.update);
export const useRecordAppeal = () => useProceedingMutation(proceedingAPI.appeal);
export const useRemoveProceeding = () => useProceedingMutation(proceedingAPI.remove);
