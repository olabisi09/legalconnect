"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  RiDeleteBinLine,
  RiEditLine,
  RiFileLine,
  RiGroupLine,
  RiLockLine,
  RiSendPlaneLine,
  RiUserLine,
} from "@remixicon/react";
import { AppButton } from "@/components/app-button";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { ConfirmDialog } from "@/app/(dashboard)/billing/_components/invoice-dialogs";
import { useDownloadDocument } from "@/hooks/features/use-documents";
import {
  useConversation,
  useConversationMessages,
  useDeleteCaseMessage,
  useEditCaseMessage,
  useMarkConversationRead,
  useSendConversationMessage,
} from "@/hooks/features/use-messages";
import { normalizeApiError } from "@/lib/error";
import { formatDateTimeString } from "@/lib/formatter";
import { cn } from "@/lib/utils";
import { useAuthStore } from "@/store/auth-store";
import type { CaseMessage } from "@/types/message";
import { AttachmentPicker, PickedDocument, PickedDocuments } from "./attachment-picker";

/** Your own messages in team and direct chats can be changed for 15 minutes. */
const EDIT_WINDOW_MS = 15 * 60_000;

function chatError(err: unknown) {
  const e = normalizeApiError(err);
  if (e.errorCode === "MESSAGE_LOCKED")
    return "Messages can only be changed for 15 minutes after sending.";
  if (e.errorCode === "CONVERSATION_READ_ONLY")
    return "This chat is read-only now that its team is archived.";
  if (e.errorCode === "ATTACHMENT_NOT_AVAILABLE")
    return "One of the attached documents isn't available.";
  return e.message;
}

/** A team chat or direct chat: messages oldest first, refreshed every 30 seconds. */
export function ConversationThread({ conversationId }: { conversationId: string }) {
  const { data: detail } = useConversation(conversationId);
  const query = useConversationMessages(conversationId);
  const myId = useAuthStore((s) => s.user?.id);
  const markRead = useMarkConversationRead();

  const messages = useMemo(() => {
    const seen = new Set<string>();
    return (query.data?.pages ?? [])
      .flatMap((p) => p.data)
      .filter((m) => (seen.has(m.id) ? false : (seen.add(m.id), true)));
  }, [query.data]);

  // Once shown, mark everything up to the newest message read for me.
  const markedUpTo = useRef<string | null>(null);
  const newest = messages.at(-1);
  const hasUnread = messages.some((m) => m.readByMe === false && m.senderId !== myId);
  useEffect(() => {
    if (!newest || !hasUnread || markedUpTo.current === newest.id) return;
    markedUpTo.current = newest.id;
    markRead.mutate({ id: conversationId, upToMessageId: newest.id });
  }, [newest, hasUnread, conversationId, markRead]);

  const bottom = useRef<HTMLDivElement>(null);
  useEffect(() => {
    bottom.current?.scrollIntoView({ block: "nearest" });
  }, [newest?.id]);

  const others = (detail?.participants ?? []).filter((p) => p.id !== myId);

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="border-b px-5 py-3">
        <p className="flex items-center gap-2 font-medium">
          {detail?.kind === "TEAM" ? (
            <RiGroupLine className="size-4 text-muted-foreground" />
          ) : (
            <RiUserLine className="size-4 text-muted-foreground" />
          )}
          {detail?.title ?? "…"}
        </p>
        {detail?.kind === "TEAM" && others.length ? (
          <p className="mt-0.5 truncate text-xs text-muted-foreground">
            {others.map((p) => p.name).join(", ")} and you
          </p>
        ) : null}
      </div>

      <div className="min-h-0 flex-1 space-y-3 overflow-y-auto px-5 py-4">
        {query.hasPreviousPage ? (
          <div className="text-center">
            <Button
              size="sm"
              variant="ghost"
              onClick={() => query.fetchPreviousPage()}
              disabled={query.isFetchingPreviousPage}
            >
              {query.isFetchingPreviousPage ? "Loading…" : "Show earlier messages"}
            </Button>
          </div>
        ) : null}
        {query.isLoading ? (
          <p className="py-8 text-center text-sm text-muted-foreground">Loading messages…</p>
        ) : query.isError ? (
          <p className="py-8 text-center text-sm text-destructive">
            {normalizeApiError(query.error).message}
          </p>
        ) : messages.length === 0 ? (
          <p className="py-8 text-center text-sm text-muted-foreground">
            No messages yet. Say hello.
          </p>
        ) : (
          messages.map((m) => (
            <ChatMessage
              key={m.id}
              message={m}
              mine={m.senderId === myId}
              showReaders={detail?.kind === "TEAM"}
              myId={myId}
            />
          ))
        )}
        <div ref={bottom} />
      </div>

      {detail?.readOnly ? (
        <p className="flex items-center gap-1.5 border-t px-5 py-3 text-xs text-muted-foreground">
          <RiLockLine className="size-3.5" />
          This team is archived, so its chat is read-only.
        </p>
      ) : (
        <Composer conversationId={conversationId} onSent={() => query.fetchNextPage()} />
      )}
    </div>
  );
}

function ChatMessage({
  message: m,
  mine,
  showReaders,
  myId,
}: {
  message: CaseMessage;
  mine: boolean;
  showReaders: boolean;
  myId: string | undefined;
}) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(m.content);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const edit = useEditCaseMessage();
  const remove = useDeleteCaseMessage();
  const download = useDownloadDocument();
  // Worked out when shown; the backend refuses with MESSAGE_LOCKED once the window has passed.
  const [shownAt] = useState(() => Date.now());
  const changeable = mine && shownAt - new Date(m.createdAt).getTime() < EDIT_WINDOW_MS;
  const readers = (m.readBy ?? [])
    .filter((r) => r.userId !== myId && r.userId !== m.senderId)
    .map((r) => r.name ?? "Someone");

  return (
    <div className={cn("flex", mine ? "justify-end" : "justify-start")}>
      <div
        className={cn(
          "max-w-[80%] rounded-lg border px-3.5 py-2.5 text-sm",
          mine ? "border-primary/20 bg-primary/5" : "bg-muted/40",
        )}
      >
        <p className="mb-1 text-xs text-muted-foreground">
          <span className="font-medium text-foreground">
            {mine ? "You" : (m.senderName ?? "Someone")}
          </span>{" "}
          · {formatDateTimeString(m.createdAt)}
          {m.editedAt ? " · edited" : ""}
        </p>
        {editing ? (
          <div className="space-y-2">
            <Textarea
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              aria-label="Edit message"
              className="bg-background"
            />
            <div className="flex justify-end gap-2">
              <Button size="sm" variant="ghost" onClick={() => setEditing(false)}>
                Cancel
              </Button>
              <AppButton
                size="sm"
                loading={edit.isPending}
                loadingText="Saving…"
                disabled={!draft.trim()}
                onClick={() =>
                  edit.mutate(
                    { id: m.id, content: draft.trim() },
                    {
                      onSuccess: () => setEditing(false),
                      onError: (err) => setError(chatError(err)),
                    },
                  )
                }
              >
                Save
              </AppButton>
            </div>
          </div>
        ) : (
          <p className="whitespace-pre-wrap break-words leading-relaxed">{m.content}</p>
        )}
        {m.attachments?.length ? (
          <div className="mt-2 flex flex-wrap gap-1.5">
            {m.attachments.map((a) => (
              <button
                key={a.id}
                type="button"
                onClick={() => download.mutate(a.id)}
                className="inline-flex items-center gap-1 rounded border bg-background px-2 py-0.5 text-xs hover:bg-muted"
                title="Download"
              >
                <RiFileLine className="size-3.5" />
                {a.name}
              </button>
            ))}
          </div>
        ) : null}
        {showReaders && mine && readers.length ? (
          <p className="mt-1 text-[11px] text-muted-foreground">
            Seen by{" "}
            {readers.length > 3
              ? `${readers.slice(0, 3).join(", ")} and ${readers.length - 3} more`
              : readers.join(", ")}
          </p>
        ) : null}
        {!showReaders && mine && readers.length ? (
          <p className="mt-1 text-[11px] text-muted-foreground">Seen</p>
        ) : null}
        {changeable && !editing ? (
          <div className="mt-1 flex justify-end gap-1">
            <Button size="icon-sm" variant="ghost" aria-label="Edit message" onClick={() => setEditing(true)}>
              <RiEditLine />
            </Button>
            <Button size="icon-sm" variant="ghost" aria-label="Delete message" onClick={() => setDeleting(true)}>
              <RiDeleteBinLine />
            </Button>
          </div>
        ) : null}
        {error ? <p className="mt-1 text-xs text-destructive">{error}</p> : null}
      </div>
      <ConfirmDialog
        open={deleting}
        onOpenChange={setDeleting}
        title="Delete this message?"
        description="It's removed for everyone in the chat."
        confirmLabel="Delete"
        pendingLabel="Deleting…"
        isPending={remove.isPending}
        danger
        onConfirm={async () => {
          try {
            await remove.mutateAsync(m.id);
          } catch (err) {
            setError(chatError(err));
          }
        }}
      />
    </div>
  );
}

function Composer({ conversationId, onSent }: { conversationId: string; onSent: () => void }) {
  const send = useSendConversationMessage();
  const [content, setContent] = useState("");
  const [attached, setAttached] = useState<PickedDocument[]>([]);
  const [error, setError] = useState<string | null>(null);

  const submit = () => {
    if (!content.trim()) return;
    setError(null);
    send.mutate(
      {
        id: conversationId,
        content: content.trim(),
        attachmentIds: attached.length ? attached.map((d) => d.id) : undefined,
      },
      {
        onSuccess: () => {
          setContent("");
          setAttached([]);
          onSent();
        },
        onError: (err) => setError(chatError(err)),
      },
    );
  };

  return (
    <div className="space-y-2 border-t px-5 py-3">
      <Textarea
        value={content}
        onChange={(e) => setContent(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
            e.preventDefault();
            submit();
          }
        }}
        placeholder="Write a message…"
        aria-label="Message"
        maxLength={10000}
        className="min-h-16"
      />
      <PickedDocuments value={attached} onChange={setAttached} />
      {error ? <p className="text-xs text-destructive">{error}</p> : null}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <AttachmentPicker value={attached} onChange={setAttached} disabled={send.isPending} />
          <p className="hidden text-[11px] text-muted-foreground sm:block">
            You can edit or delete a message for 15 minutes.
          </p>
        </div>
        <AppButton
          size="sm"
          loading={send.isPending}
          loadingText="Sending…"
          disabled={!content.trim()}
          onClick={submit}
        >
          <RiSendPlaneLine />
          Send
        </AppButton>
      </div>
    </div>
  );
}
