"use client";

import { useEffect } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useLiveStatus } from "@/lib/live-status";
import { useAuthStore } from "@/store/auth-store";

const STREAM_URL = "/api/proxy/events/stream";
/** Ids already handled; an event can arrive twice around a reconnect. */
const SEEN_LIMIT = 500;

type LiveData = {
  kind?: "CASE" | "TEAM" | "DIRECT";
  caseId?: string;
  conversationId?: string;
};

/**
 * One live connection per signed-in firm tab (GET /events/stream). Each event says what changed;
 * we refetch it. EventSource reconnects by itself and sends Last-Event-ID so missed events are
 * replayed; if the stream is refused outright (for example a 401), we start again after a pause.
 */
export function LiveEvents() {
  const queryClient = useQueryClient();
  const setConnected = useLiveStatus((s) => s.setConnected);
  // Platform staff have no firm, so no stream.
  const isFirmUser = useAuthStore((s) => !!s.user?.orgId);

  useEffect(() => {
    if (!isFirmUser) return;
    const seen: string[] = [];
    let lastId: string | null = null;
    let source: EventSource | null = null;
    let restart: ReturnType<typeof setTimeout> | null = null;
    let failures = 0;
    let stopped = false;

    const fresh = (e: Event) => {
      const id = (e as MessageEvent<string>).lastEventId;
      if (!id) return true;
      lastId = id;
      if (seen.includes(id)) return false;
      seen.push(id);
      if (seen.length > SEEN_LIMIT) seen.shift();
      return true;
    };
    const data = (e: Event): LiveData => {
      try {
        return JSON.parse((e as MessageEvent<string>).data || "{}");
      } catch {
        return {};
      }
    };
    const refreshThread = (d: LiveData) => {
      if (d.kind === "CASE" && d.caseId) {
        queryClient.invalidateQueries({ queryKey: ["case-messages", d.caseId] });
      } else if (d.conversationId) {
        queryClient.invalidateQueries({ queryKey: ["conversation-messages", d.conversationId] });
      }
    };

    const connect = () => {
      const url = lastId ? `${STREAM_URL}?lastEventId=${encodeURIComponent(lastId)}` : STREAM_URL;
      source = new EventSource(url);
      source.onopen = () => {
        failures = 0;
        setConnected(true);
      };
      source.onerror = () => {
        setConnected(false);
        // CONNECTING: the browser is retrying by itself. CLOSED: it gave up, so we retry.
        if (source?.readyState === EventSource.CLOSED && !stopped) {
          source.close();
          failures += 1;
          restart = setTimeout(connect, Math.min(5_000 * 2 ** (failures - 1), 120_000));
        }
      };
      for (const name of ["message.created", "message.updated", "message.deleted"]) {
        source.addEventListener(name, (e) => {
          if (!fresh(e)) return;
          refreshThread(data(e));
          queryClient.invalidateQueries({ queryKey: ["inbox"] });
        });
      }
      source.addEventListener("message.read", (e) => {
        if (fresh(e)) refreshThread(data(e));
      });
      source.addEventListener("unread.changed", (e) => {
        if (!fresh(e)) return;
        queryClient.invalidateQueries({ queryKey: ["inbox-unread"] });
        queryClient.invalidateQueries({ queryKey: ["inbox"] });
      });
      source.addEventListener("notification.created", (e) => {
        if (!fresh(e)) return;
        queryClient.invalidateQueries({ queryKey: ["notifications"] });
        queryClient.invalidateQueries({ queryKey: ["unread-count"] });
      });
    };

    connect();
    return () => {
      stopped = true;
      if (restart) clearTimeout(restart);
      source?.close();
      setConnected(false);
    };
  }, [isFirmUser, queryClient, setConnected]);

  return null;
}
