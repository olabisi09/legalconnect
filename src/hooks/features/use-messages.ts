import { useEffect } from "react";
import { conversationAPI, inboxAPI, messageAPI } from "@/lib/api";
import { useLivePollInterval } from "@/lib/live-status";
import type {
  InboxKind,
  MessageCursor,
  MessagePage,
  MessageVisibility,
} from "@/types/message";
import {
  keepPreviousData,
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";


/**
 * A thread, oldest first. The first page is the latest 30; earlier pages come before it
 * (?before=first id), and every 30 seconds we ask for anything newer (?after=last id).
 */
function useThread(key: unknown[], fetchPage: (cursor: MessageCursor) => Promise<MessagePage>, enabled: boolean) {
  const query = useInfiniteQuery({
    queryKey: key,
    queryFn: ({ pageParam }) => fetchPage(pageParam),
    initialPageParam: {} as MessageCursor,
    // Always one more "page": whatever arrived after the newest message we have.
    getNextPageParam: (_last, pages): MessageCursor => {
      const newest = pages.flatMap((p) => p.data).at(-1);
      return newest ? { after: newest.id } : {};
    },
    getPreviousPageParam: (first): MessageCursor | undefined =>
      first.hasOlder && first.data[0] ? { before: first.data[0].id } : undefined,
    enabled,
    // Refetching every stored page repeats the polling; new messages come via fetchNextPage.
    refetchOnWindowFocus: false,
  });
  // Live events refresh the thread; polling is the safety net (fast only while they're down).
  const pollMs = useLivePollInterval();
  const { fetchNextPage, isSuccess } = query;
  useEffect(() => {
    if (!isSuccess) return;
    const timer = setInterval(() => fetchNextPage(), pollMs);
    return () => clearInterval(timer);
  }, [fetchNextPage, isSuccess, pollMs]);
  return query;
}

export const useCaseMessages = (caseId: string | undefined, visibility?: MessageVisibility) =>
  useThread(
    ["case-messages", caseId, visibility ?? "ALL"],
    (cursor) => messageAPI.list({ caseId: caseId!, cursor, visibility }),
    !!caseId,
  );

export const useConversationMessages = (id: string | null) =>
  useThread(
    ["conversation-messages", id],
    (cursor) => conversationAPI.messages({ id: id!, cursor }),
    !!id,
  );

export const useConversation = (id: string | null) =>
  useQuery({
    queryKey: ["conversation", id],
    queryFn: () => conversationAPI.get(id!),
    enabled: !!id,
  });

export const useInbox = (kind: InboxKind | undefined, search: string) => {
  const pollMs = useLivePollInterval();
  return useQuery({
    queryKey: ["inbox", kind ?? "ALL", search],
    queryFn: () => inboxAPI.list({ kind, search: search || undefined, size: 50 }),
    placeholderData: keepPreviousData,
    refetchInterval: pollMs,
  });
};

/** Unread messages across case threads, team chats and direct chats. */
export const useInboxUnread = () => {
  const pollMs = useLivePollInterval();
  return useQuery({
    queryKey: ["inbox-unread"],
    queryFn: inboxAPI.unreadCount,
    refetchInterval: pollMs,
    retry: false,
  });
};

/** After a send, edit or delete: refetch the thread (edits change stored pages) and the inbox. */
const useMessageMutation = <T, R>(mutationFn: (vars: T) => Promise<R>) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn,
    // Errors show in the thread, not as a toast.
    onError: () => {},
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["case-messages"] });
      queryClient.invalidateQueries({ queryKey: ["conversation-messages"] });
      queryClient.invalidateQueries({ queryKey: ["inbox"] });
    },
  });
};

export const useSendCaseMessage = () => useMessageMutation(messageAPI.send);
export const useSendConversationMessage = () => useMessageMutation(conversationAPI.send);
export const useEditCaseMessage = () => useMessageMutation(messageAPI.edit);
export const useDeleteCaseMessage = () => useMessageMutation(messageAPI.remove);
export const useStartDirectChat = () => useMessageMutation(conversationAPI.direct);

/** Marking read changes unread counts, not the thread, so only those are refreshed. */
const useReadMutation = <T, R>(mutationFn: (vars: T) => Promise<R>) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn,
    onError: () => {},
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["inbox"] });
      queryClient.invalidateQueries({ queryKey: ["inbox-unread"] });
    },
  });
};

export const useMarkCaseMessageRead = () => useReadMutation(messageAPI.markReadUpTo);
export const useMarkConversationRead = () => useReadMutation(conversationAPI.markReadUpTo);
