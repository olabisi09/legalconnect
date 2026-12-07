"use client";

import { useState } from "react";
import { toast } from "sonner";
import { AppEmpty } from "@/components/app-empty";
import { DataTable } from "@/components/data-table";
import type { TableColumnDef } from "@/components/data-table-features";
import { Filters, type FilterField } from "@/components/filters";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  useApproveHoldRelease,
  useApproveTrustPayment,
  useCancelTrustFunding,
  useCancelTrustPayment,
  useRejectHoldRelease,
  useRejectTrustPayment,
  useRequestHoldRelease,
  useResendFundingNotice,
  useReverseTrustTransaction,
  useTrustApprovals,
  useTrustCashBook,
  useTrustFundingRequests,
  useTrustHolds,
  useTrustTransactions,
} from "@/hooks/features/use-trust";
import { formatCalendarDate, formatMoney } from "@/lib/formatter";
import { ConfirmDialog } from "@/app/(dashboard)/billing/_components/invoice-dialogs";
import {
  TRUST_PAYMENT_METHOD_LABELS,
  TRUST_TRANSACTION_TYPES,
  type TrustApprovalParams,
  type TrustFundingParams,
  type TrustFundingRequest,
  type TrustHold,
  type TrustHoldParams,
  type TrustPaymentApproval,
  type TrustTransaction,
  type TrustTransactionType,
} from "@/types/trust";
import {
  ApprovalStatusBadge,
  FundingStatusBadge,
  HoldStatusBadge,
  isMoneyIn,
  TRANSACTION_TYPE_LABELS,
  TransactionTypeLabel,
} from "./trust-badges";
import { NoteDialog } from "./trust-dialogs";

const DANGER = "border-lc-stamp/40 text-lc-stamp hover:bg-lc-stamp/10";
const POSITIVE = "border-lc-ledger/40 text-lc-ledger hover:bg-lc-ledger/10";

const Mono = ({ children, className = "" }: { children: React.ReactNode; className?: string }) => (
  <span className={`font-plexmono text-[12.5px] tabular-nums ${className}`}>{children}</span>
);

/** "by Grace Danladi · 6 Dec 2026", leaving out whatever is missing. */
const byOn = (name: string | null | undefined, at: string | null | undefined) =>
  [name ? `by ${name}` : "", at ? formatCalendarDate(at) : ""].filter(Boolean).join(" · ");

function ClientCell({
  clientName,
  caseNumber,
}: {
  clientName: string | null;
  caseNumber: string | null;
}) {
  return (
    <p className="grid gap-0.5">
      <span className="max-w-48 truncate">{clientName || "—"}</span>
      {caseNumber ? (
        <span className="font-plexmono text-xs text-muted-foreground">{caseNumber}</span>
      ) : null}
    </p>
  );
}

function ActionButtons({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex justify-end gap-1.5" onClick={(e) => e.stopPropagation()}>
      {children}
    </div>
  );
}

// ─── Transactions ──────────────────────────────────────────────────────────

function ReverseAction({ tx }: { tx: TrustTransaction }) {
  const [open, setOpen] = useState(false);
  const reverse = useReverseTrustTransaction();
  if (!tx.availableActions?.includes("REVERSE")) return null;
  const paired = tx.transactionType === "TRANSFER_OUT" || tx.transactionType === "TRANSFER_IN";
  return (
    <ActionButtons>
      <Button variant="outline" size="xs" className={DANGER} onClick={() => setOpen(true)}>
        Reverse
      </Button>
      {open ? (
        <NoteDialog
          open
          onOpenChange={setOpen}
          title="Reverse entry"
          description={
            <>
              Records an opposite entry for{" "}
              {formatMoney(tx.amount, tx.currency)} so the ledger is back where
              it was. The original stays on record.
              {tx.invoiceNumber
                ? ` The payment on ${tx.invoiceNumber} is reversed too, so it's owed again.`
                : ""}
              {paired ? " Both halves of the transfer are reversed." : ""}
            </>
          }
          label="Reason"
          required
          confirmLabel="Reverse"
          pendingLabel="Reversing..."
          danger
          isPending={reverse.isPending}
          onConfirm={async (reason) => {
            await reverse.mutateAsync({ id: tx.id, reason: reason! });
            toast.success("Entry reversed");
          }}
        />
      ) : null}
    </ActionButtons>
  );
}

function transactionColumns(showClient: boolean): Array<TableColumnDef<TrustTransaction>> {
  const columns: Array<TableColumnDef<TrustTransaction>> = [
    {
      accessorKey: "transactionDate",
      header: "Date",
      cell: (row) => formatCalendarDate(row.getValue<string>()),
    },
    {
      accessorKey: "transactionType",
      header: "Type",
      cell: ({ row }) => (
        <div className="grid gap-1">
          <TransactionTypeLabel value={row.original.transactionType} />
          {row.original.reversed ? (
            <span className="text-[11px] text-lc-stamp">Reversed</span>
          ) : null}
        </div>
      ),
    },
    {
      id: "details",
      header: "Details",
      cell: ({ row }) => {
        const t = row.original;
        const bits = [
          t.counterparty,
          t.paymentMethod ? TRUST_PAYMENT_METHOD_LABELS[t.paymentMethod] : null,
          t.reference,
        ].filter(Boolean);
        return (
          <p className="grid max-w-72 gap-0.5">
            <span className="truncate">
              {t.invoiceNumber ? `Invoice ${t.invoiceNumber}` : t.description || "—"}
            </span>
            {bits.length ? (
              <span className="truncate text-xs text-muted-foreground">{bits.join(" · ")}</span>
            ) : null}
            {t.complianceFlags?.length ? (
              <span className="text-[11px] text-lc-stamp">
                {t.complianceFlags.join(" · ").replaceAll("_", " ").toLowerCase()}
              </span>
            ) : null}
          </p>
        );
      },
    },
    {
      accessorKey: "amount",
      header: "Amount",
      cell: ({ row }) => {
        const t = row.original;
        // A reversal can go either way, so read the direction from the balance itself.
        const into =
          t.transactionType === "REVERSAL"
            ? t.balanceAfter >= t.balanceBefore
            : isMoneyIn(t.transactionType);
        return (
          <Mono className={into ? "text-lc-ledger" : "text-lc-stamp"}>
            {into ? "+" : "−"}
            {formatMoney(Math.abs(t.amount), t.currency)}
          </Mono>
        );
      },
    },
    {
      accessorKey: "balanceAfter",
      header: "Balance",
      cell: ({ row }) => <Mono>{formatMoney(row.original.balanceAfter, row.original.currency)}</Mono>,
    },
    {
      accessorKey: "createdByName",
      header: "By",
      cell: (row) => <span className="text-xs text-muted-foreground">{row.getValue<string | null>() || "—"}</span>,
    },
    { id: "actions", header: "", cell: ({ row }) => <ReverseAction tx={row.original} /> },
  ];
  if (showClient) {
    columns.splice(2, 0, {
      accessorKey: "clientName",
      header: "Client",
      cell: ({ row }) => (
        <ClientCell clientName={row.original.clientName} caseNumber={row.original.caseNumber} />
      ),
    });
  }
  return columns;
}

/** One client's ledger, or the whole account's cash book (every client's entries). */
export function TransactionsTable({
  subledgerId,
  accountId,
  pageSize: initialSize = 20,
}: {
  subledgerId?: string;
  accountId?: string;
  pageSize?: number;
}) {
  const [pageNumber, setPageNumber] = useState(0);
  const [pageSize, setPageSize] = useState(initialSize);
  const [types, setTypes] = useState<string[]>([]);
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const common = {
    from: from || undefined,
    to: to || undefined,
    type: types.length ? (types as TrustTransactionType[]) : undefined,
    page: pageNumber,
    size: pageSize,
  };
  const ledgerQuery = useTrustTransactions({ subledgerId: subledgerId ?? "", ...common });
  const bookQuery = useTrustCashBook({ accountId: subledgerId ? "" : (accountId ?? ""), ...common });
  const { data, isLoading } = subledgerId ? ledgerQuery : bookQuery;
  const reset = <T,>(set: (v: T) => void) => (v: T) => {
    set(v);
    setPageNumber(0);
  };

  const filterFields: FilterField[] = [
    {
      key: "type",
      label: "Type",
      type: "multi-select",
      value: types,
      onChange: reset(setTypes),
      options: TRUST_TRANSACTION_TYPES.map((t) => ({ value: t, label: TRANSACTION_TYPE_LABELS[t] })),
    },
  ];

  return (
    <div className="grid gap-3">
      <section className="flex flex-wrap items-center gap-2">
        <Filters fields={filterFields} />
        <div className="flex items-center gap-1.5">
          <Input
            type="date"
            aria-label="From"
            className="w-38"
            value={from}
            onChange={(e) => reset(setFrom)(e.target.value)}
          />
          <span className="text-xs text-muted-foreground">to</span>
          <Input
            type="date"
            aria-label="To"
            className="w-38"
            value={to}
            onChange={(e) => reset(setTo)(e.target.value)}
          />
        </div>
      </section>
      <DataTable
        data={data?.data ?? []}
        columns={transactionColumns(!subledgerId)}
        loading={isLoading}
        emptyComponent={<AppEmpty title="No entries" description="Nothing recorded for these filters." />}
        pagination={{
          pageNumber,
          pageSize,
          onPageChange: setPageNumber,
          onPageSizeChange: setPageSize,
          totalItems: data?.pagination?.total ?? 0,
        }}
      />
    </div>
  );
}

// ─── Holds ─────────────────────────────────────────────────────────────────

export function HoldActions({ hold }: { hold: TrustHold }) {
  const [dialog, setDialog] = useState<"request" | "approve" | "reject" | null>(null);
  const request = useRequestHoldRelease();
  const approve = useApproveHoldRelease();
  const reject = useRejectHoldRelease();
  const actions = hold.availableActions ?? [];
  if (!actions.length) return null;
  const amount = formatMoney(hold.amount, hold.currency);
  return (
    <ActionButtons>
      {actions.includes("REQUEST_RELEASE") ? (
        <Button variant="outline" size="xs" onClick={() => setDialog("request")}>
          Ask to release
        </Button>
      ) : null}
      {actions.includes("APPROVE_RELEASE") ? (
        <Button variant="outline" size="xs" className={POSITIVE} onClick={() => setDialog("approve")}>
          Approve release
        </Button>
      ) : null}
      {actions.includes("REJECT_RELEASE") ? (
        <Button variant="outline" size="xs" className={DANGER} onClick={() => setDialog("reject")}>
          Keep held
        </Button>
      ) : null}
      {dialog === "request" ? (
        <NoteDialog
          open
          onOpenChange={(o) => !o && setDialog(null)}
          title="Ask to release"
          description={`Says the condition for the ${amount} hold is met: “${hold.releaseCondition}”. A second person has to approve before it can be paid out.`}
          label="Note (optional)"
          confirmLabel="Ask to release"
          pendingLabel="Asking..."
          isPending={request.isPending}
          onConfirm={async (note) => {
            await request.mutateAsync({ id: hold.id, note });
            toast.success("Release asked for");
          }}
        />
      ) : null}
      <ConfirmDialog
        open={dialog === "approve"}
        onOpenChange={(o) => !o && setDialog(null)}
        title="Approve release"
        description={`Releases ${amount} held until: “${hold.releaseCondition}”. It can then be paid out.${hold.releaseNote ? ` Note: ${hold.releaseNote}` : ""}`}
        confirmLabel="Approve release"
        pendingLabel="Approving..."
        isPending={approve.isPending}
        onConfirm={async () => {
          await approve.mutateAsync(hold.id);
          toast.success("Hold released");
        }}
      />
      {dialog === "reject" ? (
        <NoteDialog
          open
          onOpenChange={(o) => !o && setDialog(null)}
          title="Keep the money held"
          description={`Turns down the release of ${amount}. It stays held.`}
          label="Why (optional)"
          confirmLabel="Keep held"
          pendingLabel="Saving..."
          danger
          isPending={reject.isPending}
          onConfirm={async (note) => {
            await reject.mutateAsync({ id: hold.id, note });
            toast.success("Release turned down");
          }}
        />
      ) : null}
    </ActionButtons>
  );
}

function holdColumns(showClient: boolean): Array<TableColumnDef<TrustHold>> {
  const columns: Array<TableColumnDef<TrustHold>> = [
    {
      accessorKey: "status",
      header: "Status",
      cell: ({ row }) => <HoldStatusBadge value={row.original.status} />,
    },
    {
      accessorKey: "amount",
      header: "Amount",
      cell: ({ row }) => <Mono>{formatMoney(row.original.amount, row.original.currency)}</Mono>,
    },
    {
      accessorKey: "releaseCondition",
      header: "Held until",
      cell: ({ row }) => (
        <p className="grid max-w-72 gap-0.5">
          <span className="line-clamp-2">{row.original.releaseCondition}</span>
          {row.original.releaseNote ? (
            <span className="text-xs text-muted-foreground">Note: {row.original.releaseNote}</span>
          ) : null}
        </p>
      ),
    },
    {
      id: "progress",
      header: "Last step",
      cell: ({ row }) => {
        const h = row.original;
        const text =
          h.status === "RELEASED"
            ? `Released ${byOn(h.releasedByName, h.releasedAt)}`
            : h.status === "RELEASE_REQUESTED"
              ? `Release asked ${byOn(h.releaseRequestedByName, h.releaseRequestedAt)}`
              : h.rejectedAt
                ? `Release turned down ${byOn(h.rejectedByName, h.rejectedAt)}`
                : `Held ${byOn(h.placedByName, h.placedAt)}`;
        return <span className="text-xs text-muted-foreground">{text}</span>;
      },
    },
    { id: "actions", header: "", cell: ({ row }) => <HoldActions hold={row.original} /> },
  ];
  if (showClient) {
    columns.splice(1, 0, {
      accessorKey: "clientName",
      header: "Client",
      cell: ({ row }) => (
        <ClientCell clientName={row.original.clientName} caseNumber={row.original.caseNumber} />
      ),
    });
  }
  return columns;
}

export function HoldsTable({
  params,
  showClient = true,
  emptyText = "No holds.",
}: {
  params: TrustHoldParams;
  showClient?: boolean;
  emptyText?: string;
}) {
  const [pageNumber, setPageNumber] = useState(0);
  const [pageSize, setPageSize] = useState(params.size ?? 20);
  const { data, isLoading } = useTrustHolds({ ...params, page: pageNumber, size: pageSize });
  return (
    <DataTable
      data={data?.data ?? []}
      columns={holdColumns(showClient)}
      loading={isLoading}
      emptyText={emptyText}
      pagination={{
        pageNumber,
        pageSize,
        onPageChange: setPageNumber,
        onPageSizeChange: setPageSize,
        totalItems: data?.pagination?.total ?? 0,
      }}
    />
  );
}

// ─── Funding requests ──────────────────────────────────────────────────────

export function FundingActions({ request }: { request: TrustFundingRequest }) {
  const [confirm, setConfirm] = useState<"cancel" | "resend" | null>(null);
  const cancel = useCancelTrustFunding();
  const resend = useResendFundingNotice();
  const actions = request.availableActions ?? [];
  if (!actions.length) return null;
  const amount = formatMoney(request.amount, request.currency);
  return (
    <ActionButtons>
      {actions.includes("RESEND_NOTICE") ? (
        <Button variant="outline" size="xs" onClick={() => setConfirm("resend")}>
          Email again
        </Button>
      ) : null}
      {actions.includes("CANCEL") ? (
        <Button variant="outline" size="xs" className={DANGER} onClick={() => setConfirm("cancel")}>
          Cancel
        </Button>
      ) : null}
      <ConfirmDialog
        open={confirm === "resend"}
        onOpenChange={(o) => !o && setConfirm(null)}
        title="Email the request again"
        description={`Sends ${request.clientName ?? "the client"} the link to pay ${amount} into trust again.${request.lastNoticeSentAt ? ` Last sent ${formatCalendarDate(request.lastNoticeSentAt)}.` : ""}`}
        confirmLabel="Send email"
        pendingLabel="Sending..."
        isPending={resend.isPending}
        onConfirm={async () => {
          await resend.mutateAsync(request.id);
          toast.success("Email sent");
        }}
      />
      <ConfirmDialog
        open={confirm === "cancel"}
        onOpenChange={(o) => !o && setConfirm(null)}
        title="Cancel funding request"
        description={`The ${amount} pay link stops working. This is final.`}
        confirmLabel="Cancel request"
        pendingLabel="Cancelling..."
        danger
        isPending={cancel.isPending}
        onConfirm={async () => {
          await cancel.mutateAsync(request.id);
          toast.success("Funding request cancelled");
        }}
      />
    </ActionButtons>
  );
}

function fundingColumns(showClient: boolean): Array<TableColumnDef<TrustFundingRequest>> {
  const columns: Array<TableColumnDef<TrustFundingRequest>> = [
    {
      accessorKey: "status",
      header: "Status",
      cell: ({ row }) => <FundingStatusBadge value={row.original.status} />,
    },
    {
      accessorKey: "amount",
      header: "Amount",
      cell: ({ row }) => <Mono>{formatMoney(row.original.amount, row.original.currency)}</Mono>,
    },
    {
      accessorKey: "purpose",
      header: "For",
      cell: ({ row }) => (
        <p className="grid max-w-64 gap-0.5">
          <span className="line-clamp-2">{row.original.purpose}</span>
          {row.original.holdCondition ? (
            <span className="text-xs text-muted-foreground">Held until: {row.original.holdCondition}</span>
          ) : null}
        </p>
      ),
    },
    {
      id: "progress",
      header: "Last step",
      cell: ({ row }) => {
        const f = row.original;
        const text =
          f.status === "PAID"
            ? `Paid ${f.paidAt ? formatCalendarDate(f.paidAt) : ""}`
            : f.status === "CANCELLED"
              ? `Cancelled ${byOn(f.cancelledByName, f.cancelledAt)}`
              : `Asked ${byOn(f.requestedByName, f.requestedAt)}${f.lastNoticeSentAt ? ` · emailed ${formatCalendarDate(f.lastNoticeSentAt)}` : ""}`;
        return <span className="text-xs text-muted-foreground">{text}</span>;
      },
    },
    { id: "actions", header: "", cell: ({ row }) => <FundingActions request={row.original} /> },
  ];
  if (showClient) {
    columns.splice(1, 0, {
      accessorKey: "clientName",
      header: "Client",
      cell: ({ row }) => (
        <ClientCell clientName={row.original.clientName} caseNumber={row.original.caseNumber} />
      ),
    });
  }
  return columns;
}

export function FundingTable({
  params,
  showClient = true,
  withFilters = false,
  emptyText = "No funding requests.",
}: {
  params: TrustFundingParams;
  showClient?: boolean;
  withFilters?: boolean;
  emptyText?: string;
}) {
  const [pageNumber, setPageNumber] = useState(0);
  const [pageSize, setPageSize] = useState(params.size ?? 20);
  const [statuses, setStatuses] = useState<string[]>([]);
  const { data, isLoading } = useTrustFundingRequests({
    ...params,
    status: statuses.length ? (statuses as TrustFundingParams["status"]) : params.status,
    page: pageNumber,
    size: pageSize,
  });
  return (
    <div className="grid gap-3">
      {withFilters ? (
        <section className="flex flex-wrap items-center gap-2">
          <Filters
            fields={[
              {
                key: "status",
                label: "Status",
                type: "multi-select",
                value: statuses,
                onChange: (v) => {
                  setStatuses(v);
                  setPageNumber(0);
                },
                options: [
                  { value: "OPEN", label: "Waiting for payment" },
                  { value: "PAID", label: "Paid" },
                  { value: "CANCELLED", label: "Cancelled" },
                ],
              },
            ]}
          />
        </section>
      ) : null}
      <DataTable
        data={data?.data ?? []}
        columns={fundingColumns(showClient)}
        loading={isLoading}
        emptyText={emptyText}
        pagination={{
          pageNumber,
          pageSize,
          onPageChange: setPageNumber,
          onPageSizeChange: setPageSize,
          totalItems: data?.pagination?.total ?? 0,
        }}
      />
    </div>
  );
}

// ─── Payments waiting for a second person ──────────────────────────────────

export function ApprovalActions({ approval }: { approval: TrustPaymentApproval }) {
  const [dialog, setDialog] = useState<"approve" | "reject" | "cancel" | null>(null);
  const approve = useApproveTrustPayment();
  const reject = useRejectTrustPayment();
  const cancel = useCancelTrustPayment();
  const actions = approval.availableActions ?? [];
  if (!actions.length) return null;
  const amount = formatMoney(approval.amount, approval.currency);
  const what = approval.invoiceNumber
    ? `paying ${approval.invoiceNumber} (${amount})`
    : `paying out ${amount}${approval.counterparty ? ` to ${approval.counterparty}` : ""}`;
  return (
    <ActionButtons>
      {actions.includes("APPROVE") ? (
        <Button variant="outline" size="xs" className={POSITIVE} onClick={() => setDialog("approve")}>
          Approve
        </Button>
      ) : null}
      {actions.includes("REJECT") ? (
        <Button variant="outline" size="xs" className={DANGER} onClick={() => setDialog("reject")}>
          Reject
        </Button>
      ) : null}
      {actions.includes("CANCEL") ? (
        <Button variant="outline" size="xs" onClick={() => setDialog("cancel")}>
          Withdraw
        </Button>
      ) : null}
      <ConfirmDialog
        open={dialog === "approve"}
        onOpenChange={(o) => !o && setDialog(null)}
        title="Approve payment"
        description={`Approves ${what} from ${approval.clientName ?? "the client"}'s trust ledger. The money moves now.`}
        confirmLabel="Approve and pay"
        pendingLabel="Approving..."
        isPending={approve.isPending}
        onConfirm={async () => {
          await approve.mutateAsync(approval.id);
          toast.success("Payment approved and made");
        }}
      />
      {dialog === "reject" ? (
        <NoteDialog
          open
          onOpenChange={(o) => !o && setDialog(null)}
          title="Reject payment"
          description={`Turns down ${what}. No money moves.`}
          label="Why (optional)"
          confirmLabel="Reject"
          pendingLabel="Rejecting..."
          danger
          isPending={reject.isPending}
          onConfirm={async (note) => {
            await reject.mutateAsync({ id: approval.id, note });
            toast.success("Payment rejected");
          }}
        />
      ) : null}
      <ConfirmDialog
        open={dialog === "cancel"}
        onOpenChange={(o) => !o && setDialog(null)}
        title="Withdraw payment request"
        description={`Withdraws your request for ${what}. No money moves.`}
        confirmLabel="Withdraw"
        pendingLabel="Withdrawing..."
        danger
        isPending={cancel.isPending}
        onConfirm={async () => {
          await cancel.mutateAsync(approval.id);
          toast.success("Payment request withdrawn");
        }}
      />
    </ActionButtons>
  );
}

function approvalColumns(showClient: boolean): Array<TableColumnDef<TrustPaymentApproval>> {
  const columns: Array<TableColumnDef<TrustPaymentApproval>> = [
    {
      accessorKey: "status",
      header: "Status",
      cell: ({ row }) => <ApprovalStatusBadge value={row.original.status} />,
    },
    {
      accessorKey: "amount",
      header: "Amount",
      cell: ({ row }) => <Mono>{formatMoney(row.original.amount, row.original.currency)}</Mono>,
    },
    {
      id: "what",
      header: "Payment",
      cell: ({ row }) => {
        const a = row.original;
        return (
          <p className="grid max-w-72 gap-0.5">
            <span>
              {a.invoiceNumber
                ? `Pay invoice ${a.invoiceNumber}`
                : `${TRANSACTION_TYPE_LABELS[a.transactionType] ?? a.transactionType}${a.counterparty ? ` to ${a.counterparty}` : ""}`}
            </span>
            {a.reference || a.description ? (
              <span className="truncate text-xs text-muted-foreground">
                {[a.reference, a.description].filter(Boolean).join(" · ")}
              </span>
            ) : null}
          </p>
        );
      },
    },
    {
      id: "progress",
      header: "Last step",
      cell: ({ row }) => {
        const a = row.original;
        const text =
          a.status === "PENDING_APPROVAL"
            ? `Asked ${byOn(a.requestedByName, a.requestedAt)}`
            : `${a.status === "APPROVED" ? "Approved" : a.status === "REJECTED" ? "Rejected" : "Withdrawn"} ${byOn(a.decidedByName, a.decidedAt)}${a.decisionNote ? ` · ${a.decisionNote}` : ""}`;
        return <span className="text-xs text-muted-foreground">{text}</span>;
      },
    },
    { id: "actions", header: "", cell: ({ row }) => <ApprovalActions approval={row.original} /> },
  ];
  if (showClient) {
    columns.splice(1, 0, {
      accessorKey: "clientName",
      header: "Client",
      cell: ({ row }) => (
        <ClientCell clientName={row.original.clientName} caseNumber={row.original.caseNumber} />
      ),
    });
  }
  return columns;
}

export function ApprovalsTable({
  params,
  showClient = true,
  emptyText = "No payments waiting for approval.",
}: {
  params: TrustApprovalParams;
  showClient?: boolean;
  emptyText?: string;
}) {
  const [pageNumber, setPageNumber] = useState(0);
  const [pageSize, setPageSize] = useState(params.size ?? 20);
  const { data, isLoading } = useTrustApprovals({ ...params, page: pageNumber, size: pageSize });
  return (
    <DataTable
      data={data?.data ?? []}
      columns={approvalColumns(showClient)}
      loading={isLoading}
      emptyText={emptyText}
      pagination={{
        pageNumber,
        pageSize,
        onPageChange: setPageNumber,
        onPageSizeChange: setPageSize,
        totalItems: data?.pagination?.total ?? 0,
      }}
    />
  );
}
