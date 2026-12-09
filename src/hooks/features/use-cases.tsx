import { caseAPI, directoryAPI, standingTeamAPI } from "@/lib/api";
import { CaseParams } from "@/types/case";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";

const CASE_QUERY_KEY = "cases";
const CASE_DETAILS_QUERY_KEY = "caseDetails";

export const useCases = (params?: CaseParams) => {
  return useQuery({
    queryKey: [CASE_QUERY_KEY, params],
    queryFn: () => caseAPI.getCases(params),
  });
};

export const useCaseDetails = (caseId: string) => {
  return useQuery({
    queryKey: [CASE_DETAILS_QUERY_KEY, caseId],
    queryFn: () => caseAPI.getCaseDetails(caseId),
    enabled: !!caseId,
  });
};

export const useCreateCase = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: caseAPI.createCase,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [CASE_QUERY_KEY] });
    },
  });
};

export const useUpdateCase = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ caseId, payload }: { caseId: string; payload: any }) =>
      caseAPI.updateCase(caseId, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [CASE_QUERY_KEY] });
      queryClient.invalidateQueries({ queryKey: [CASE_DETAILS_QUERY_KEY] });
    },
  });
};

export const useDeleteCase = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: caseAPI.deleteCase,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [CASE_QUERY_KEY] });
    },
  });
};

const useCaseMutation = <T,>(mutationFn: (vars: T) => Promise<unknown>) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [CASE_QUERY_KEY] });
      queryClient.invalidateQueries({ queryKey: [CASE_DETAILS_QUERY_KEY] });
    },
  });
};

export const useTransitionCase = () => useCaseMutation(caseAPI.transitionCase);
export const useOverrideStage = () => useCaseMutation(caseAPI.overrideStage);
export const useAddCaseNote = () => useCaseMutation(caseAPI.addNote);

export const useApplyLegalHold = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: caseAPI.applyLegalHold,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [CASE_QUERY_KEY] });
      queryClient.invalidateQueries({ queryKey: [CASE_DETAILS_QUERY_KEY] });
    },
  });
};

export const useRemoveLegalHold = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: caseAPI.removeLegalHold,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [CASE_QUERY_KEY] });
      queryClient.invalidateQueries({ queryKey: [CASE_DETAILS_QUERY_KEY] });
    },
  });
};

export const useCreateDeadline = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: caseAPI.createDeadline,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [CASE_QUERY_KEY] });
      queryClient.invalidateQueries({ queryKey: [CASE_DETAILS_QUERY_KEY] });
    },
  });
};

/** Errors stay in the team dialog rather than a toast. */
const useTeamMutation = <T,>(mutationFn: (vars: T) => Promise<unknown>) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn,
    onError: () => {},
    // A place on the team changes what the case's documents and messages show.
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [CASE_QUERY_KEY] });
      queryClient.invalidateQueries({ queryKey: [CASE_DETAILS_QUERY_KEY] });
      queryClient.invalidateQueries({ queryKey: ["documents"] });
      queryClient.invalidateQueries({ queryKey: ["case-messages"] });
    },
  });
};

export const useAddCaseTeamMember = () => useTeamMutation(caseAPI.addTeamMember);
export const useRemoveCaseTeamMember = () =>
  useTeamMutation(caseAPI.removeTeamMember);
export const useAssignStandingTeam = () =>
  useTeamMutation(caseAPI.assignStandingTeam);

/** Everyone in the firm (names for team members, and to pick from). */
export const useFirmDirectory = (enabled = true) =>
  useQuery({
    queryKey: ["firm-directory"],
    queryFn: () => directoryAPI.search({ size: 200 }),
    enabled,
    staleTime: 5 * 60_000,
  });

/** Standing teams; quietly empty for people who can't read them. */
export const useStandingTeams = (enabled = true) =>
  useQuery({
    queryKey: ["standing-teams"],
    queryFn: standingTeamAPI.list,
    enabled,
    retry: false,
    staleTime: 5 * 60_000,
  });
