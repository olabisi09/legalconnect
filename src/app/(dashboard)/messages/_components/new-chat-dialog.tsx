"use client";

import { useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { useFirmDirectory } from "@/hooks/features/use-cases";
import { useStartDirectChat } from "@/hooks/features/use-messages";
import { normalizeApiError } from "@/lib/error";
import { useAuthStore } from "@/store/auth-store";
import { personName } from "@/app/(dashboard)/cases/_components/case-team";

/** Pick a colleague; opens your existing chat with them, or starts one. */
export function NewChatDialog({
  open,
  onOpenChange,
  onStarted,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onStarted: (conversationId: string) => void;
}) {
  const myId = useAuthStore((s) => s.user?.id);
  const { data, isLoading } = useFirmDirectory(open);
  const start = useStartDirectChat();
  const [search, setSearch] = useState("");
  const [error, setError] = useState<string | null>(null);
  const term = search.trim().toLowerCase();
  const people = (data?.data ?? []).filter(
    (u) =>
      u.id !== myId &&
      (!term ||
        `${personName(u)} ${u.email}`.toLowerCase().includes(term)),
  );

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>New message</DialogTitle>
          <DialogDescription>
            Choose a colleague. If you&apos;ve messaged them before, your chat opens.
          </DialogDescription>
        </DialogHeader>
        <Input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search people"
          aria-label="Search people"
          autoFocus
        />
        <div className="max-h-72 overflow-y-auto rounded-md border">
          {isLoading ? (
            <p className="p-3 text-sm text-muted-foreground">Loading…</p>
          ) : people.length === 0 ? (
            <p className="p-3 text-sm text-muted-foreground">Nobody matches.</p>
          ) : (
            people.map((u) => (
              <button
                key={u.id}
                type="button"
                disabled={start.isPending}
                onClick={() => {
                  setError(null);
                  start.mutate(u.id, {
                    onSuccess: (c) => {
                      onOpenChange(false);
                      onStarted(c.id);
                    },
                    onError: (err) => setError(normalizeApiError(err).message),
                  });
                }}
                className="block w-full border-b px-3 py-2 text-left text-sm last:border-0 hover:bg-muted disabled:opacity-50"
              >
                <span className="font-medium">{personName(u)}</span>
                <span className="ml-2 text-xs text-muted-foreground">{u.email}</span>
              </button>
            ))
          )}
        </div>
        {error ? <p className="text-xs text-destructive">{error}</p> : null}
      </DialogContent>
    </Dialog>
  );
}
