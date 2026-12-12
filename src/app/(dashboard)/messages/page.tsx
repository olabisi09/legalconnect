"use client";

import { Suspense, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  RiChat3Line,
  RiEditBoxLine,
  RiFolderLine,
  RiGroupLine,
  RiUserLine,
} from "@remixicon/react";
import { AppButton } from "@/components/app-button";
import { Input } from "@/components/ui/input";
import { useInbox, useInboxUnread } from "@/hooks/features/use-messages";
import { useDebounce } from "@/hooks/use-debounce";
import { formatRelativeTime } from "@/lib/formatter";
import { cn } from "@/lib/utils";
import type { InboxItem, InboxKind } from "@/types/message";
import { ConversationThread } from "./_components/conversation-thread";
import { NewChatDialog } from "./_components/new-chat-dialog";

const KINDS: { value: InboxKind | "ALL"; label: string }[] = [
  { value: "ALL", label: "All" },
  { value: "CASE", label: "Cases" },
  { value: "TEAM", label: "Teams" },
  { value: "DIRECT", label: "Direct" },
];

const KIND_ICON = { CASE: RiFolderLine, TEAM: RiGroupLine, DIRECT: RiUserLine };

export default function MessagesPage() {
  // Reads the URL's query (filter, open chat), so it renders inside Suspense.
  return (
    <Suspense fallback={null}>
      <Inbox />
    </Suspense>
  );
}

function Inbox() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const kindParam = searchParams.get("kind") as InboxKind | null;
  const kind = kindParam && ["CASE", "TEAM", "DIRECT"].includes(kindParam) ? kindParam : undefined;
  const openId = searchParams.get("c");
  const setQuery = (next: { kind?: InboxKind | "ALL"; c?: string }) => {
    const q = new URLSearchParams(searchParams.toString());
    if (next.kind) {
      if (next.kind === "ALL") q.delete("kind");
      else q.set("kind", next.kind);
    }
    if (next.c) q.set("c", next.c);
    router.replace(`?${q.toString()}`, { scroll: false });
  };

  const [search, setSearch] = useState("");
  const debounced = useDebounce(search.trim(), 300);
  const { data, isLoading } = useInbox(kind, debounced);
  const unread = useInboxUnread().data;
  const [newChat, setNewChat] = useState(false);
  const items = data?.data ?? [];

  // Case threads live on the case page, with its documents and the client.
  const open = (item: InboxItem) => {
    if (item.kind === "CASE" && item.caseId) router.push(`/cases/${item.caseId}?tab=messages`);
    else if (item.conversationId) setQuery({ c: item.conversationId });
  };

  return (
    <div>
      <p className="font-plexmono text-[11px] font-semibold uppercase tracking-[0.14em] text-primary">
        Practice
      </p>
      <div className="mt-2 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-newsreader text-[28px] font-medium text-foreground">Messages</h1>
          <p className="mt-1.5 max-w-xl text-sm text-muted-foreground">
            Case threads, team chats and direct messages in one place.
          </p>
        </div>
        <AppButton onClick={() => setNewChat(true)}>
          <RiEditBoxLine />
          New message
        </AppButton>
      </div>

      <div className="mt-6 grid h-[calc(100vh-15rem)] min-h-[28rem] grid-cols-1 overflow-hidden rounded-lg border md:grid-cols-[22rem_1fr]">
        <aside className={cn("flex min-h-0 flex-col border-r", openId && "hidden md:flex")}>
          <div className="space-y-2 border-b p-3">
            <div className="flex gap-1" role="tablist" aria-label="Which threads">
              {KINDS.map((k) => {
                const count =
                  k.value === "ALL" ? unread?.total : unread?.byKind?.[k.value as InboxKind];
                const selected = (kind ?? "ALL") === k.value;
                return (
                  <button
                    key={k.value}
                    type="button"
                    role="tab"
                    aria-selected={selected}
                    onClick={() => setQuery({ kind: k.value })}
                    className={cn(
                      "inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs",
                      selected
                        ? "bg-muted font-medium text-foreground"
                        : "text-muted-foreground hover:text-foreground",
                    )}
                  >
                    {k.label}
                    {count ? (
                      <span className="rounded-full bg-primary px-1.5 font-plexmono text-[10px] leading-4 text-primary-foreground">
                        {count}
                      </span>
                    ) : null}
                  </button>
                );
              })}
            </div>
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by name or case"
              aria-label="Search threads"
            />
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto">
            {isLoading ? (
              <p className="p-4 text-sm text-muted-foreground">Loading…</p>
            ) : items.length === 0 ? (
              <p className="p-4 text-sm text-muted-foreground">
                {debounced ? "Nothing matches that search." : "No conversations yet."}
              </p>
            ) : (
              <ul>
                {items.map((item) => (
                  <InboxRow
                    key={`${item.kind}-${item.caseId ?? item.conversationId}`}
                    item={item}
                    selected={!!openId && item.conversationId === openId}
                    onOpen={() => open(item)}
                  />
                ))}
              </ul>
            )}
          </div>
        </aside>

        <section className={cn("min-h-0", !openId && "hidden md:block")}>
          {openId ? (
            <ConversationThread key={openId} conversationId={openId} />
          ) : (
            <div className="flex h-full flex-col items-center justify-center gap-2 text-sm text-muted-foreground">
              <RiChat3Line className="size-6" />
              Choose a conversation, or start a new one.
            </div>
          )}
        </section>
      </div>

      <NewChatDialog
        key={newChat ? "open" : "closed"}
        open={newChat}
        onOpenChange={setNewChat}
        onStarted={(id) => setQuery({ c: id })}
      />
    </div>
  );
}

function InboxRow({
  item,
  selected,
  onOpen,
}: {
  item: InboxItem;
  selected: boolean;
  onOpen: () => void;
}) {
  const Icon = KIND_ICON[item.kind];
  const unread = item.unreadCount > 0;
  const last = item.lastMessage;
  return (
    <li>
      <button
        type="button"
        onClick={onOpen}
        className={cn(
          "flex w-full gap-3 border-b px-3 py-3 text-left hover:bg-muted/40",
          selected && "bg-muted/60",
        )}
      >
        <span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-full bg-muted">
          <Icon className="size-4 text-muted-foreground" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="flex items-baseline justify-between gap-2">
            <span className={cn("truncate text-sm", unread ? "font-semibold" : "font-medium")}>
              {item.title}
            </span>
            {last ? (
              <span className="shrink-0 font-plexmono text-[10px] text-muted-foreground">
                {formatRelativeTime(last.createdAt)}
              </span>
            ) : null}
          </span>
          <span className="mt-0.5 flex items-center gap-2">
            <span
              className={cn(
                "line-clamp-1 flex-1 text-xs",
                unread ? "text-foreground" : "text-muted-foreground",
              )}
            >
              {last
                ? `${last.senderName ? `${last.senderName}: ` : ""}${last.preview}`
                : "No messages yet"}
            </span>
            {item.hasUnreadFromClient ? (
              <span className="shrink-0 rounded bg-amber-100 px-1.5 text-[10px] font-medium text-amber-800">
                Client
              </span>
            ) : null}
            {unread ? (
              <span className="shrink-0 rounded-full bg-primary px-1.5 font-plexmono text-[10px] leading-4 text-primary-foreground">
                {item.unreadCount}
              </span>
            ) : null}
          </span>
        </span>
      </button>
    </li>
  );
}
