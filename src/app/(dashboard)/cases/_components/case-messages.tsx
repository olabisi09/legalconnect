"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  RiAttachment2,
  RiCheckDoubleLine,
  RiCloseLine,
  RiDeleteBinLine,
  RiEditLine,
  RiFileLine,
  RiLockLine,
  RiSendPlaneLine,
  RiUserSharedLine,
} from "@remixicon/react";
import { AppButton } from "@/components/app-button";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Textarea } from "@/components/ui/textarea";
import { ConfirmDialog } from "@/app/(dashboard)/billing/_components/invoice-dialogs";
import {
  useCaseMessages,
  useDeleteCaseMessage,
  useEditCaseMessage,
  useMarkCaseMessageRead,
  useSendCaseMessage,
} from "@/hooks/features/use-messages";
import { normalizeApiError } from "@/lib/error";
import { formatDateTimeString } from "@/lib/formatter";
import { cn } from "@/lib/utils";
import { useAuthStore } from "@/store/auth-store";
import type { CaseDocument } from "@/types/document";
import type { CaseMessage, MessageVisibility } from "@/types/message";
import { personName, useNameFor } from "./case-team";

type Filter = "ALL" | MessageVisibility;

const FILTERS: { value: Filter; label: string }[] = [
  { value: "ALL", label: "All" },
  { value: "CLIENT", label: "With the client" },
  { value: "INTERNAL", label: "Internal" },
];

/** Documents the case's clients can open: shared with them, or their own uploads. */
const clientCanOpen = (d: CaseDocument) =>
  !!d.sharedWithClient || d.source === "CLIENT";

function messageError(err: unknown) {
  const e = normalizeApiError(err);
  if (e.errorCode === "ATTACHMENT_NOT_AVAILABLE")
    return "The client can't open one of the attached documents. Share it with the client first, or remove it.";
  if (e.errorCode === "MESSAGE_LOCKED")
    return "The client can see this message, so it can't be changed. Send a follow-up instead.";
  return e.message;
}

export function CaseMessages({
  caseId,
  documents,
  canSend,
  onOpenDocument,
}: {
  caseId: string;
  documents: CaseDocument[];
  /** Sending needs write access on the case. */
  canSend: boolean;
  onOpenDocument: (id: string) => void;
}) {
  const [filter, setFilter] = useState<Filter>("ALL");
  const query = useCaseMessages(
    caseId,
    filter === "ALL" ? undefined : filter,
  );
  const myId = useAuthStore((s) => s.user?.id);
  const nameFor = useNameFor();
  const markRead = useMarkCaseMessageRead();
  const docName = useMemo(() => {
    const byId = new Map(documents.map((d) => [d.id, d.fileName]));
    return (id: string) => byId.get(id) ?? "Document";
  }, [documents]);

  // Newest page first from the backend; shown oldest at the top.
  const messages = useMemo(
    () => (query.data?.pages ?? []).flatMap((p) => p.data).slice().reverse(),
    [query.data],
  );

  // Reads are per person: once shown, mark everything up to the newest message read for me.
  const markedUpTo = useRef<string | null>(null);
  const newest = messages.at(-1);
  const hasUnread = messages.some(
    (m) => m.readByMe === false && !(m.senderType === "STAFF" && m.senderId === myId),
  );
  useEffect(() => {
    if (!newest || !hasUnread || markedUpTo.current === newest.id) return;
    markedUpTo.current = newest.id;
    markRead.mutate({ caseId, upToMessageId: newest.id });
  }, [newest, hasUnread, caseId, markRead]);

  const bottom = useRef<HTMLDivElement>(null);
  const newestId = newest?.id;
  useEffect(() => {
    bottom.current?.scrollIntoView({ block: "nearest" });
  }, [newestId]);

  return (
    <div className="rounded-lg border">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b px-4 py-2.5">
        <div className="flex gap-1" role="tablist" aria-label="Which messages">
          {FILTERS.map((f) => (
            <button
              key={f.value}
              type="button"
              role="tab"
              aria-selected={filter === f.value}
              onClick={() => setFilter(f.value)}
              className={cn(
                "rounded-md px-2.5 py-1 text-xs transition-colors",
                filter === f.value
                  ? "bg-muted font-medium text-foreground"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              {f.label}
            </button>
          ))}
        </div>
        <p className="text-xs text-muted-foreground">
          Internal messages stay in the firm. Messages to the client show in
          their portal and can&apos;t be changed once sent.
        </p>
      </div>

      <div className="max-h-[32rem] space-y-3 overflow-y-auto px-4 py-4">
        {query.hasNextPage ? (
          <div className="text-center">
            <Button
              size="sm"
              variant="ghost"
              onClick={() => query.fetchNextPage()}
              disabled={query.isFetchingNextPage}
            >
              {query.isFetchingNextPage ? "Loading…" : "Show older messages"}
            </Button>
          </div>
        ) : null}
        {query.isLoading ? (
          <p className="py-8 text-center text-sm text-muted-foreground">
            Loading messages…
          </p>
        ) : query.isError ? (
          <p className="py-8 text-center text-sm text-muted-foreground">
            {normalizeApiError(query.error).status === 403
              ? "Messages are for the case's team. Add yourself to the team to read them."
              : normalizeApiError(query.error).message}
          </p>
        ) : messages.length === 0 ? (
          <p className="py-8 text-center text-sm text-muted-foreground">
            {filter === "INTERNAL"
              ? "No internal messages yet."
              : filter === "CLIENT"
                ? "No messages with the client yet."
                : "No messages on this case yet."}
          </p>
        ) : (
          messages.map((m) => (
            <MessageRow
              key={m.id}
              message={m}
              mine={m.senderId === myId && m.senderType === "STAFF"}
              sender={
                m.senderType === "CLIENT"
                  ? m.senderName || "Client"
                  : (personName(nameFor(m.senderId)) ?? m.senderName ?? "Staff")
              }
              docName={docName}
              onOpenDocument={onOpenDocument}
              myId={myId}
            />
          ))
        )}
        <div ref={bottom} />
      </div>

      {canSend ? (
        <Composer caseId={caseId} documents={documents} />
      ) : (
        <p className="border-t px-4 py-3 text-xs text-muted-foreground">
          Sending messages needs write access on this case.
        </p>
      )}
    </div>
  );
}

function MessageRow({
  message: m,
  mine,
  sender,
  docName,
  onOpenDocument,
  myId,
}: {
  message: CaseMessage;
  mine: boolean;
  sender: string;
  docName: (id: string) => string;
  onOpenDocument: (id: string) => void;
  myId: string | undefined;
}) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(m.content);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const edit = useEditCaseMessage();
  const remove = useDeleteCaseMessage();
  const fromClient = m.senderType === "CLIENT";
  const toClient = !fromClient && m.visibility === "CLIENT";
  // What the client can see stays as sent.
  const changeable = mine && m.visibility === "INTERNAL";

  return (
    <div className={cn("flex", mine ? "justify-end" : "justify-start")}>
      <div
        className={cn(
          "max-w-[85%] rounded-lg border px-3.5 py-2.5 text-sm",
          fromClient
            ? "border-amber-200 bg-amber-50"
            : toClient
              ? "border-blue-200 bg-blue-50"
              : "bg-muted/40",
        )}
      >
        <div className="mb-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-muted-foreground">
          <span className="font-medium text-foreground">
            {mine ? "You" : sender}
          </span>
          {fromClient ? (
            <span className="inline-flex items-center gap-1 text-amber-800">
              <RiUserSharedLine className="size-3.5" />
              From the client
            </span>
          ) : toClient ? (
            <span className="inline-flex items-center gap-1 text-blue-800">
              <RiUserSharedLine className="size-3.5" />
              To the client
            </span>
          ) : (
            <span className="inline-flex items-center gap-1">
              <RiLockLine className="size-3.5" />
              Internal
            </span>
          )}
          <span>· {formatDateTimeString(m.createdAt)}</span>
          {m.editedAt ? <span>· edited</span> : null}
        </div>

        {editing ? (
          <div className="space-y-2">
            <Textarea
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              aria-label="Edit message"
              className="bg-background"
            />
            <div className="flex justify-end gap-2">
              <Button
                size="sm"
                variant="ghost"
                onClick={() => {
                  setEditing(false);
                  setDraft(m.content);
                  setError(null);
                }}
              >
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
                      onError: (err) => setError(messageError(err)),
                    },
                  )
                }
              >
                Save
              </AppButton>
            </div>
          </div>
        ) : (
          <p className="whitespace-pre-wrap break-words leading-relaxed">
            {m.content}
          </p>
        )}

        {m.attachmentIds?.length ? (
          <div className="mt-2 flex flex-wrap gap-1.5">
            {m.attachmentIds.map((id) => (
              <button
                key={id}
                type="button"
                onClick={() => onOpenDocument(id)}
                className="inline-flex items-center gap-1 rounded border bg-background px-2 py-0.5 text-xs hover:bg-muted"
              >
                <RiFileLine className="size-3.5" />
                {docName(id)}
              </button>
            ))}
          </div>
        ) : null}

        <SeenBy message={m} myId={myId} toClient={toClient} />

        {changeable && !editing ? (
          <div className="mt-1.5 flex justify-end gap-1">
            <Button
              size="icon-sm"
              variant="ghost"
              aria-label="Edit message"
              onClick={() => setEditing(true)}
            >
              <RiEditLine />
            </Button>
            <Button
              size="icon-sm"
              variant="ghost"
              aria-label="Delete message"
              onClick={() => setDeleting(true)}
            >
              <RiDeleteBinLine />
            </Button>
          </div>
        ) : null}
        {error ? (
          <p className="mt-1.5 text-xs text-destructive">{error}</p>
        ) : null}
      </div>
      <ConfirmDialog
        open={deleting}
        onOpenChange={setDeleting}
        title="Delete this message?"
        description="It's removed for everyone in the firm."
        confirmLabel="Delete"
        pendingLabel="Deleting…"
        isPending={remove.isPending}
        danger
        onConfirm={async () => {
          try {
            await remove.mutateAsync(m.id);
          } catch (err) {
            setError(messageError(err));
          }
        }}
      />
    </div>
  );
}

function Composer({
  caseId,
  documents,
}: {
  caseId: string;
  documents: CaseDocument[];
}) {
  const send = useSendCaseMessage();
  const [content, setContent] = useState("");
  const [visibility, setVisibility] = useState<MessageVisibility>("INTERNAL");
  const [attached, setAttached] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const toClient = visibility === "CLIENT";
  const byId = new Map(documents.map((d) => [d.id, d]));
  // Attachments the client couldn't open would be refused; flag them before sending.
  const blocked = toClient
    ? attached.filter((id) => {
        const d = byId.get(id);
        return d && !clientCanOpen(d);
      })
    : [];

  const submit = () => {
    if (!content.trim() || blocked.length) return;
    setError(null);
    send.mutate(
      {
        caseId,
        content: content.trim(),
        visibility,
        attachmentIds: attached.length ? attached : undefined,
      },
      {
        onSuccess: () => {
          setContent("");
          setAttached([]);
        },
        onError: (err) => setError(messageError(err)),
      },
    );
  };

  return (
    <div className="space-y-2 border-t px-4 py-3">
      <div className="flex flex-wrap items-center gap-2 text-xs">
        <span className="text-muted-foreground">Send as</span>
        <div className="flex rounded-md border p-0.5">
          <button
            type="button"
            aria-pressed={!toClient}
            onClick={() => setVisibility("INTERNAL")}
            className={cn(
              "inline-flex items-center gap-1 rounded px-2 py-1",
              !toClient
                ? "bg-muted font-medium"
                : "text-muted-foreground hover:text-foreground",
            )}
          >
            <RiLockLine className="size-3.5" />
            Internal message
          </button>
          <button
            type="button"
            aria-pressed={toClient}
            onClick={() => setVisibility("CLIENT")}
            className={cn(
              "inline-flex items-center gap-1 rounded px-2 py-1",
              toClient
                ? "bg-blue-100 font-medium text-blue-900"
                : "text-muted-foreground hover:text-foreground",
            )}
          >
            <RiUserSharedLine className="size-3.5" />
            To the client
          </button>
        </div>
        {toClient ? (
          <span className="text-blue-800">
            The client sees this in their portal and gets an email. It
            can&apos;t be edited or deleted.
          </span>
        ) : null}
      </div>

      <Textarea
        value={content}
        onChange={(e) => setContent(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
            e.preventDefault();
            submit();
          }
        }}
        placeholder={
          toClient ? "Write to the client…" : "Write a note for the team…"
        }
        aria-label="Message"
        maxLength={10000}
        className="min-h-20"
      />

      {attached.length ? (
        <div className="flex flex-wrap gap-1.5">
          {attached.map((id) => {
            const d = byId.get(id);
            const bad = blocked.includes(id);
            return (
              <span
                key={id}
                className={cn(
                  "inline-flex items-center gap-1 rounded border px-2 py-0.5 text-xs",
                  bad && "border-destructive/40 bg-destructive/5 text-destructive",
                )}
              >
                <RiFileLine className="size-3.5" />
                {d?.fileName ?? "Document"}
                {bad ? " · not shared with the client" : ""}
                <button
                  type="button"
                  aria-label={`Remove ${d?.fileName ?? "attachment"}`}
                  onClick={() => setAttached((a) => a.filter((x) => x !== id))}
                >
                  <RiCloseLine className="size-3.5" />
                </button>
              </span>
            );
          })}
        </div>
      ) : null}

      {error ? <p className="text-xs text-destructive">{error}</p> : null}

      <div className="flex items-center justify-between gap-2">
        <Popover>
          <PopoverTrigger
            render={
              <Button size="sm" variant="ghost" disabled={!documents.length} />
            }
          >
            <RiAttachment2 />
            Attach documents
          </PopoverTrigger>
          <PopoverContent align="start" className="w-80 p-2">
            <p className="px-1 pb-2 text-xs text-muted-foreground">
              {toClient
                ? "Only documents shared with the client, or that they uploaded, can go to the client."
                : "Documents on this case."}
            </p>
            <div className="max-h-64 space-y-0.5 overflow-y-auto">
              {documents.map((d) => {
                const unavailable = toClient && !clientCanOpen(d);
                const checked = attached.includes(d.id);
                return (
                  <label
                    key={d.id}
                    className={cn(
                      "flex cursor-pointer items-start gap-2 rounded px-1.5 py-1.5 text-sm hover:bg-muted",
                      unavailable && !checked && "cursor-not-allowed opacity-50",
                    )}
                  >
                    <Checkbox
                      className="mt-0.5"
                      checked={checked}
                      disabled={unavailable && !checked}
                      onCheckedChange={(v: boolean) =>
                        setAttached((a) =>
                          v
                            ? a.length >= 10
                              ? a
                              : [...a, d.id]
                            : a.filter((x) => x !== d.id),
                        )
                      }
                    />
                    <span className="min-w-0">
                      <span className="block truncate">{d.fileName}</span>
                      {unavailable ? (
                        <span className="block text-xs text-muted-foreground">
                          Not shared with the client
                        </span>
                      ) : null}
                    </span>
                  </label>
                );
              })}
            </div>
          </PopoverContent>
        </Popover>
        <AppButton
          size="sm"
          loading={send.isPending}
          loadingText="Sending…"
          disabled={!content.trim() || blocked.length > 0}
          onClick={submit}
          className={toClient ? "bg-blue-700 text-white hover:bg-blue-800" : ""}
        >
          <RiSendPlaneLine />
          {toClient ? "Send to the client" : "Send"}
        </AppButton>
      </div>
    </div>
  );
}

/** Who has read a message: colleagues by name, and for a message to the client, the client. */
function SeenBy({
  message: m,
  myId,
  toClient,
}: {
  message: CaseMessage;
  myId: string | undefined;
  toClient: boolean;
}) {
  const readers = (m.readBy ?? []).filter(
    (r) => r.userId !== myId && r.userId !== m.senderId,
  );
  const staff = readers.filter((r) => r.readerType === "STAFF").map((r) => r.name ?? "Someone");
  const clients = readers.filter((r) => r.readerType === "CLIENT");
  const clientSeenAt = clients[0]?.readAt ?? m.clientReadAt;
  if (!toClient && staff.length === 0) return null;

  const names =
    staff.length > 3 ? `${staff.slice(0, 3).join(", ")} and ${staff.length - 3} more` : staff.join(", ");
  return (
    <div className="mt-1.5 space-y-0.5 text-[11px] text-muted-foreground">
      {toClient ? (
        <p className="inline-flex items-center gap-1">
          <RiCheckDoubleLine className={cn("size-3.5", clientSeenAt && "text-blue-700")} />
          {clientSeenAt
            ? `Seen by ${clients.length > 1 ? `${clients.length} clients` : (clients[0]?.name ?? "the client")} ${formatDateTimeString(clientSeenAt)}`
            : "Not seen by the client yet"}
        </p>
      ) : null}
      {staff.length ? <p>Seen by {names}</p> : null}
    </div>
  );
}
