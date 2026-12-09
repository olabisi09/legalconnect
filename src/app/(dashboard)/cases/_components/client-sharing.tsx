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
import { useClientReview } from "@/hooks/features/use-documents";
import { normalizeApiError } from "@/lib/error";
import { AppButton } from "@/components/app-button";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import type { ClientDocumentFields } from "@/types/document";

/** The drawer's client section: a client's upload to review, or a firm document to share. */
export function ClientPortalSection({
  doc,
}: {
  doc: { id: string; createdAt: string } & ClientDocumentFields;
}) {
  return doc.source === "CLIENT" ? (
    <ClientUploadReview doc={doc} />
  ) : (
    <ClientSharingCard documentId={doc.id} />
  );
}

const REVIEW_TEXT = {
  PENDING_REVIEW: "Waiting for review. The client sees it as under review.",
  ACCEPTED: "Accepted",
  REJECTED: "Turned down",
} as const;

function ClientUploadReview({
  doc,
}: {
  doc: { id: string; createdAt: string } & ClientDocumentFields;
}) {
  const review = useClientReview();
  const [rejecting, setRejecting] = useState(false);
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);
  const status = doc.clientReviewStatus ?? "PENDING_REVIEW";

  const decide = (decision: "ACCEPTED" | "REJECTED") => {
    setError(null);
    review.mutate(
      { id: doc.id, decision, reason: decision === "REJECTED" ? reason.trim() : undefined },
      {
        onSuccess: () => {
          setRejecting(false);
          toast.success(decision === "ACCEPTED" ? "Upload accepted" : "Upload turned down");
        },
        onError: (err) => {
          const e = normalizeApiError(err);
          setError(
            e.errorCode === "DOCUMENT_ALREADY_REVIEWED"
              ? "Someone has already reviewed this upload."
              : e.errorCode === "REVIEW_REASON_REQUIRED"
                ? "Say why it's turned down; the client sees the reason."
                : e.message,
          );
        },
      },
    );
  };

  return (
    <div className="mt-4 rounded-[3px] border border-amber-200 bg-amber-50/50 p-4">
      <p className="font-plexmono text-[10px] uppercase tracking-wide text-muted-foreground">
        Uploaded by the client
      </p>
      <p className="mt-2 text-[13px]">
        {formatDateTimeString(doc.createdAt)} · {REVIEW_TEXT[status]}
        {status !== "PENDING_REVIEW" && doc.clientReviewedAt
          ? ` on ${formatDateTimeString(doc.clientReviewedAt)}`
          : ""}
      </p>
      {status === "REJECTED" && doc.clientReviewReason ? (
        <p className="mt-1 text-[13px] text-muted-foreground">Reason: {doc.clientReviewReason}</p>
      ) : null}
      {status === "PENDING_REVIEW" ? (
        <div className="mt-3 flex gap-2">
          <AppButton
            size="xs"
            loading={review.isPending && !rejecting}
            loadingText="Accepting…"
            onClick={() => decide("ACCEPTED")}
          >
            Accept
          </AppButton>
          <Button
            size="xs"
            variant="outline"
            onClick={() => {
              setError(null);
              setRejecting(true);
            }}
          >
            Turn down
          </Button>
        </div>
      ) : null}
      {error && !rejecting ? <p className="mt-2 text-xs text-destructive">{error}</p> : null}

      <Dialog open={rejecting} onOpenChange={setRejecting}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Turn down this upload?</DialogTitle>
            <DialogDescription>
              The client is told, with your reason. The file stays on the case.
            </DialogDescription>
          </DialogHeader>
          <Textarea
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="For example: the scan is unreadable, please upload a clearer copy."
            aria-label="Reason"
            maxLength={1000}
          />
          {error ? <p className="text-xs text-destructive">{error}</p> : null}
          <DialogFooter>
            <Button variant="outline" onClick={() => setRejecting(false)} disabled={review.isPending}>
              Back
            </Button>
            <AppButton
              className="bg-destructive text-white hover:bg-destructive/90"
              loading={review.isPending}
              loadingText="Turning down…"
              disabled={!reason.trim()}
              onClick={() => decide("REJECTED")}
            >
              Turn down
            </AppButton>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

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
