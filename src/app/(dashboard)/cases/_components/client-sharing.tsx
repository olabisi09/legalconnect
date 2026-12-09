"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/app/(dashboard)/billing/_components/invoice-dialogs";
import {
  useDocumentShares,
  useRevokeDocumentShare,
  useShareDocument,
} from "@/hooks/features/use-documents";
import { formatDateTimeString } from "@/lib/formatter";

/**
 * Whether the case's portal clients can see this document. Clients only ever see documents
 * shared with them (a CASE_CLIENTS share); sharing also tells them by email and in the portal.
 */
export function ClientSharingCard({ documentId }: { documentId: string }) {
  const { data: shares, isLoading } = useDocumentShares(documentId);
  const share = useShareDocument();
  const revoke = useRevokeDocumentShare();
  const [confirm, setConfirm] = useState<"share" | "stop" | null>(null);

  const clientShare = (shares ?? []).find((s) => s.targetType === "CASE_CLIENTS" && !s.revoked);

  return (
    <div className="mt-4 rounded-[3px] border border-border p-4">
      <div className="flex items-center justify-between gap-3">
        <p className="font-plexmono text-[10px] uppercase tracking-wide text-muted-foreground">Client portal</p>
        {!isLoading ? (
          <Button variant="outline" size="xs" onClick={() => setConfirm(clientShare ? "stop" : "share")}>
            {clientShare ? "Stop sharing" : "Share with the client"}
          </Button>
        ) : null}
      </div>
      <p className="mt-2 text-[13px]">
        {isLoading
          ? "Loading…"
          : clientShare
            ? `Shared with the case's clients on ${formatDateTimeString(clientShare.grantedAt)}.`
            : "Not shared. The case's clients can't see this document."}
      </p>

      <ConfirmDialog
        open={confirm === "share"}
        onOpenChange={(o) => setConfirm(o ? "share" : null)}
        title="Share with the client?"
        description="The case's clients can view and download it in the portal, and are told by email and in the portal."
        confirmLabel="Share"
        pendingLabel="Sharing…"
        isPending={share.isPending}
        onConfirm={async () => {
          await share.mutateAsync({ id: documentId, targetType: "CASE_CLIENTS", accessLevel: "VIEW" });
          toast.success("Shared with the case's clients");
          setConfirm(null);
        }}
      />
      <ConfirmDialog
        open={confirm === "stop"}
        onOpenChange={(o) => setConfirm(o ? "stop" : null)}
        title="Stop sharing with the client?"
        description="It disappears from the portal. Anything they already downloaded stays with them."
        confirmLabel="Stop sharing"
        pendingLabel="Stopping…"
        isPending={revoke.isPending}
        danger
        onConfirm={async () => {
          if (!clientShare) return;
          await revoke.mutateAsync({ id: documentId, shareId: clientShare.id });
          toast.success("No longer shared with the client");
          setConfirm(null);
        }}
      />
    </div>
  );
}
