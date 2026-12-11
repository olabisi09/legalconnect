import { messageAPI } from "@/lib/api";
import type { MessageVisibility } from "@/types/message";
import {
  useInfiniteQuery,
  useMutation,
  useQueryClient,
} from "@tanstack/react-query";

const PAGE_SIZE = 30;

/** A case's messages, newest page first; refreshed every 30 seconds while shown. */
export const useCaseMessages = (
  caseId: string | undefined,
  visibility?: MessageVisibility,
) =>
  useInfiniteQuery({
    queryKey: ["case-messages", caseId, visibility ?? "ALL"],
    queryFn: ({ pageParam }) =>
      messageAPI.list({
        caseId: caseId!,
        page: pageParam,
        size: PAGE_SIZE,
        visibility,
      }),
    initialPageParam: 0,
    getNextPageParam: (last) =>
      last.pagination.hasNext ? last.pagination.page + 1 : undefined,
    enabled: !!caseId,
    refetchInterval: 30_000,
  });

const useMessageMutation = <T,>(mutationFn: (vars: T) => Promise<unknown>) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn,
    // Errors show in the thread, not as a toast.
    onError: () => {},
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: ["case-messages"] }),
  });
};

export const useSendCaseMessage = () => useMessageMutation(messageAPI.send);
export const useEditCaseMessage = () => useMessageMutation(messageAPI.edit);
export const useDeleteCaseMessage = () => useMessageMutation(messageAPI.remove);

export const useMarkCaseMessageRead = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: messageAPI.markReadUpTo,
    onError: () => {},
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: ["case-messages"] }),
  });
};
