"use client";

import { useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { toast } from "sonner";
import { RiArrowLeftLine } from "@remixicon/react";
import { AppButton } from "@/components/app-button";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { ConfirmDialog } from "@/app/(dashboard)/billing/_components/invoice-dialogs";
import {
  useActivateSandbox,
  useApproveMerchant,
  useApproveSettlementChange,
  usePlatformDownloadKyc,
  usePlatformMerchant,
  usePromoteProduction,
  useRecordSettlementRef,
  useRejectMerchant,
  useRejectSettlementChange,
} from "@/hooks/features/use-merchant";
import { normalizeApiError } from "@/lib/error";
import { formatDateString } from "@/lib/formatter";
import type { PlatformMerchantAction } from "@/types/merchant";
import {
  accountOf,
  addressOf,
  Detail,
  DocumentRow,
  MerchantStatusBadge,
} from "../../../settings/payments/_components/merchant-parts";
import { PlatformGuard } from "../../_components/platform-guard";

type Pending =
  | "APPROVE"
  | "REJECT"
  | "RECORD_SETTLEMENT_REF"
  | "ACTIVATE_SANDBOX"
  | "PROMOTE_PRODUCTION"
  | "APPROVE_SETTLEMENT_CHANGE"
  | "REJECT_SETTLEMENT_CHANGE"
  | null;

/** A dialog with one text field: a reason or a Credo service code. */
function TextDialog({
  open,
  onOpenChange,
  title,
  description,
  label,
  multiline,
  required,
  confirmLabel,
  isPending,
  onConfirm,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  title: string;
  description: string;
  label: string;
  multiline?: boolean;
  required?: boolean;
  confirmLabel: string;
  isPending: boolean;
  onConfirm: (value: string) => Promise<unknown>;
}) {
  const [value, setValue] = useState("");
  const close = (o: boolean) => {
    if (!o) setValue("");
    onOpenChange(o);
  };
  return (
    <Dialog open={open} onOpenChange={close}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>
        <div className="space-y-1">
          <Label htmlFor="platform-text">{label}</Label>
          {multiline ? (
            <Textarea id="platform-text" value={value} onChange={(e) => setValue(e.target.value)} />
          ) : (
            <Input id="platform-text" value={value} onChange={(e) => setValue(e.target.value)} />
          )}
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => close(false)} disabled={isPending}>
            Cancel
          </Button>
          <AppButton
            loading={isPending}
            loadingText="Saving…"
            disabled={required && !value.trim()}
            onClick={async () => {
              await onConfirm(value.trim());
              close(false);
            }}
          >
            {confirmLabel}
          </AppButton>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function MerchantReview({ orgId }: { orgId: string }) {
  const { data: m, isLoading, error } = usePlatformMerchant(orgId);
  const download = usePlatformDownloadKyc();
  const approve = useApproveMerchant();
  const reject = useRejectMerchant();
  const recordRef = useRecordSettlementRef();
  const sandbox = useActivateSandbox();
  const production = usePromoteProduction();
  const approveChange = useApproveSettlementChange();
  const rejectChange = useRejectSettlementChange();
  const [pending, setPending] = useState<Pending>(null);

  if (isLoading) return <p className="text-sm text-muted-foreground">Loading…</p>;
  if (error || !m) {
    return (
      <p className="text-sm text-destructive">
        {error ? normalizeApiError(error).message : "No application for this firm."}
      </p>
    );
  }

  const actions = new Set(m.availableActions ?? []);
  const can = (a: PlatformMerchantAction) => actions.has(a);
  const change = m.latestSettlementChange?.status === "PENDING" ? m.latestSettlementChange : null;
  const close = (o: boolean) => !o && setPending(null);

  return (
    <div>
      <div className="flex flex-col gap-4 border-b pb-6 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <MerchantStatusBadge status={m.merchantStatus} label={m.statusLabel} />
            <span className="font-plexmono text-xs text-muted-foreground">{m.environment}</span>
          </div>
          <h1 className="mt-2 font-newsreader text-[26px] font-medium">{m.businessName || "—"}</h1>
          <p className="text-sm text-muted-foreground">
            {m.kycSubmittedAt ? `Submitted ${formatDateString(m.kycSubmittedAt)}` : "Not submitted yet"}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {can("REJECT") ? (
            <Button variant="outline" onClick={() => setPending("REJECT")}>
              Send back
            </Button>
          ) : null}
          {can("APPROVE") ? <Button onClick={() => setPending("APPROVE")}>Approve</Button> : null}
          {can("RECORD_SETTLEMENT_REF") ? (
            <Button variant="outline" onClick={() => setPending("RECORD_SETTLEMENT_REF")}>
              {m.providerSettlementRef ? "Change service code" : "Add Credo service code"}
            </Button>
          ) : null}
          {can("ACTIVATE_SANDBOX") ? (
            <Button onClick={() => setPending("ACTIVATE_SANDBOX")}>Turn on test payments</Button>
          ) : null}
          {can("PROMOTE_PRODUCTION") ? (
            <Button onClick={() => setPending("PROMOTE_PRODUCTION")}>Go live</Button>
          ) : null}
        </div>
      </div>

      {m.merchantStatus === "REJECTED" && m.rejectionReason ? (
        <p className="mt-4 rounded-[3px] bg-lc-stamp/8 px-3 py-2 text-[13px]">
          <span className="font-medium">Sent back: </span>
          {m.rejectionReason}
        </p>
      ) : null}

      <section className="grid gap-6 border-b py-6 md:grid-cols-[200px_1fr]">
        <h2 className="font-newsreader text-lg font-medium">Business</h2>
        <dl className="grid gap-4 sm:grid-cols-2">
          <Detail label="Registration number" value={m.businessRegistrationNumber} />
          <Detail label="Business type" value={m.businessType?.replaceAll("_", " ").toLowerCase()} />
          <Detail label="Address" value={addressOf(m)} />
          <Detail label="Contact" value={[m.contactEmail, m.contactPhone].filter(Boolean).join(" · ")} />
        </dl>
      </section>

      <section className="grid gap-6 border-b py-6 md:grid-cols-[200px_1fr]">
        <div>
          <h2 className="font-newsreader text-lg font-medium">Documents</h2>
          {m.missingKycDocuments.length ? (
            <p className="mt-1 text-xs text-lc-stamp">
              {m.missingKycDocuments.length} required missing
            </p>
          ) : null}
        </div>
        <div className="space-y-2">
          {m.kycDocuments.length ? (
            m.kycDocuments.map((d) => (
              <DocumentRow
                key={d.id}
                doc={d}
                downloading={download.isPending}
                onDownload={() => download.mutate({ orgId, id: d.id })}
              />
            ))
          ) : (
            <p className="text-[13px] text-muted-foreground">No documents uploaded.</p>
          )}
        </div>
      </section>

      <section className="grid gap-6 border-b py-6 md:grid-cols-[200px_1fr]">
        <h2 className="font-newsreader text-lg font-medium">Payout and Credo</h2>
        <dl className="grid gap-4 sm:grid-cols-2">
          <Detail label="Payout account" value={accountOf(m)} />
          <Detail label="Bank code" value={m.settlementBankCode} />
          <Detail
            label="Credo service code"
            value={<span className="font-plexmono text-xs">{m.providerSettlementRef || "Not added"}</span>}
          />
          <Detail
            label="Webhook URL for Credo"
            value={<span className="break-all font-plexmono text-xs">{m.webhookRegistrationUrl}</span>}
          />
          <Detail
            label="Test payments since"
            value={m.sandboxActivatedAt ? formatDateString(m.sandboxActivatedAt) : null}
          />
          <Detail
            label="Live since"
            value={m.productionActivatedAt ? formatDateString(m.productionActivatedAt) : null}
          />
        </dl>
      </section>

      {change ? (
        <section className="grid gap-6 py-6 md:grid-cols-[200px_1fr]">
          <h2 className="font-newsreader text-lg font-medium">Account change requested</h2>
          <div className="space-y-3 text-[13px]">
            <dl className="grid gap-4 sm:grid-cols-2">
              <Detail
                label="Current"
                value={accountOf({
                  settlementBankName: change.previousSettlementBankName,
                  settlementAccountNumber: change.previousSettlementAccountNumber,
                  settlementAccountName: change.previousSettlementAccountName,
                })}
              />
              <Detail label="New" value={accountOf(change)} />
              <Detail label="Requested" value={formatDateString(change.requestedAt)} />
            </dl>
            <div className="flex gap-2">
              {can("REJECT_SETTLEMENT_CHANGE") ? (
                <Button variant="outline" size="sm" onClick={() => setPending("REJECT_SETTLEMENT_CHANGE")}>
                  Turn down
                </Button>
              ) : null}
              {can("APPROVE_SETTLEMENT_CHANGE") ? (
                <Button size="sm" onClick={() => setPending("APPROVE_SETTLEMENT_CHANGE")}>
                  Approve change
                </Button>
              ) : null}
            </div>
          </div>
        </section>
      ) : null}

      <ConfirmDialog
        open={pending === "APPROVE"}
        onOpenChange={close}
        title="Approve this firm?"
        description="Next, set the firm up in Credo's dashboard and add its service code here. The firm's super admins get an email."
        confirmLabel="Approve"
        pendingLabel="Approving…"
        isPending={approve.isPending}
        onConfirm={async () => {
          await approve.mutateAsync(orgId);
          toast.success("Approved");
        }}
      />
      <TextDialog
        open={pending === "REJECT"}
        onOpenChange={close}
        title="Send the application back"
        description="The firm's super admins see this reason and can fix the application and submit again."
        label="What the firm needs to fix"
        multiline
        required
        confirmLabel="Send back"
        isPending={reject.isPending}
        onConfirm={async (reason) => {
          await reject.mutateAsync({ orgId, reason });
          toast.success("Sent back to the firm");
        }}
      />
      <TextDialog
        open={pending === "RECORD_SETTLEMENT_REF"}
        onOpenChange={close}
        title="Credo service code"
        description="The code created in Credo's dashboard that pays out to this firm's operating account."
        label="Service code"
        required
        confirmLabel="Save"
        isPending={recordRef.isPending}
        onConfirm={async (providerSettlementRef) => {
          await recordRef.mutateAsync({ orgId, providerSettlementRef });
          toast.success("Service code saved");
        }}
      />
      <ConfirmDialog
        open={pending === "ACTIVATE_SANDBOX"}
        onOpenChange={close}
        title="Turn on test payments?"
        description="Clients can then pay this firm with Credo's test cards. No real money moves."
        confirmLabel="Turn on"
        pendingLabel="Turning on…"
        isPending={sandbox.isPending}
        onConfirm={async () => {
          await sandbox.mutateAsync(orgId);
          toast.success("Test payments are on");
        }}
      />
      <ConfirmDialog
        open={pending === "PROMOTE_PRODUCTION"}
        onOpenChange={close}
        title="Go live?"
        description="Clients will pay this firm real money. Check that the live Credo keys and the firm's live service code are in place first."
        confirmLabel="Go live"
        pendingLabel="Going live…"
        isPending={production.isPending}
        danger
        onConfirm={async () => {
          await production.mutateAsync(orgId);
          toast.success("The firm is live");
        }}
      />
      <TextDialog
        open={pending === "APPROVE_SETTLEMENT_CHANGE"}
        onOpenChange={close}
        title="Approve the account change"
        description="Update the account in Credo's dashboard first. Enter a service code only if Credo issued a new one; leave it empty to keep the current code."
        label="New service code (optional)"
        confirmLabel="Approve change"
        isPending={approveChange.isPending}
        onConfirm={async (code) => {
          await approveChange.mutateAsync({ orgId, providerSettlementRef: code || undefined });
          toast.success("Account change approved");
        }}
      />
      <TextDialog
        open={pending === "REJECT_SETTLEMENT_CHANGE"}
        onOpenChange={close}
        title="Turn down the account change"
        description="The firm sees this reason. Payments keep going to the current account."
        label="Reason"
        multiline
        required
        confirmLabel="Turn down"
        isPending={rejectChange.isPending}
        onConfirm={async (reason) => {
          await rejectChange.mutateAsync({ orgId, reason });
          toast.success("Account change turned down");
        }}
      />
    </div>
  );
}

export default function PlatformMerchantPage() {
  const params = useParams<{ orgId: string }>();
  return (
    <PlatformGuard>
      <Link
        href="/platform"
        className="mb-4 inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
      >
        <RiArrowLeftLine className="size-4" />
        Online payments
      </Link>
      {params?.orgId ? <MerchantReview orgId={params.orgId} /> : null}
    </PlatformGuard>
  );
}
