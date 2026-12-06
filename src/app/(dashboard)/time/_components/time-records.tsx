"use client";

import { useState } from "react";
import { toast } from "sonner";
import { RiAlertLine, RiAttachment2 } from "@remixicon/react";
import { AppEmpty } from "@/components/app-empty";
import { DataTable } from "@/components/data-table";
import type { TableColumnDef } from "@/components/data-table-features";
import { Filters, type FilterField } from "@/components/filters";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { CasePicker } from "@/app/(dashboard)/hearings/_components/case-picker";
import { ConfirmDialog } from "@/app/(dashboard)/billing/_components/invoice-dialogs";
import { NoteDialog } from "@/app/(dashboard)/trust/_components/trust-dialogs";
import {
  useAllExpenses,
  useAllTime,
  useApproveExpense,
  useApproveTime,
  useCaseExpenses,
  useCaseTime,
  useDeleteExpense,
  useDeleteTime,
  useDownloadReceipt,
  useExpensesAwaitingApproval,
  useMyExpenses,
  useMyTime,
  useRejectExpense,
  useRejectTime,
  useRemoveReceipt,
  useSubmitExpense,
  useSubmitTime,
  useTimeAwaitingApproval,
} from "@/hooks/features/use-time";
import { formatCalendarDate, formatDuration, formatMoney } from "@/lib/formatter";
import { useAuthStore } from "@/store/auth-store";
import {
  EXPENSE_CATEGORY_LABELS,
  WORK_STATUSES,
  type Expense,
  type TimeEntry,
  type WorkParams,
  type WorkStatus,
} from "@/types/time";
import { ExpenseDialog, TimeDialog } from "./time-dialogs";

/** Which list a table shows: the user's own, the approval queue, or one case's. */
export type WorkScope =
  | { kind: "mine" }
  | { kind: "approvals" }
  | { kind: "case"; caseId: string }
  /** Firm-wide for admins and finance (their cases for others), optionally one person's. */
  | { kind: "firm"; userId?: string; unpricedOnly?: boolean };

const POSITIVE = "bg-lc-ledger-pale text-lc-ledger";
const NEGATIVE = "bg-lc-stamp/12 text-lc-stamp";
const NEUTRAL = "bg-secondary text-secondary-foreground";
const PENDING = "bg-primary/10 text-primary";
const DANGER = "border-lc-stamp/40 text-lc-stamp hover:bg-lc-stamp/10";
const GOOD = "border-lc-ledger/40 text-lc-ledger hover:bg-lc-ledger/10";

const STATUS_LABELS: Record<WorkStatus, string> = {
  DRAFT: "Draft",
  SUBMITTED: "Awaiting approval",
  APPROVED: "Approved",
  BILLED: "Billed",
};

/** Sent-back items are drafts with a rejection on them; call that out. */
export function WorkStatusBadge({
  status,
  sentBack,
  withdrawn,
}: {
  status: WorkStatus;
  sentBack?: boolean;
  /** The author took it back themselves (rejected by the author). */
  withdrawn?: boolean;
}) {
  const isSentBack = status === "DRAFT" && sentBack && !withdrawn;
  const tone = isSentBack
    ? NEGATIVE
    : status === "APPROVED" || status === "BILLED"
      ? POSITIVE
      : status === "SUBMITTED"
        ? PENDING
        : NEUTRAL;
  return (
    <span
      className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 font-plexmono text-[10px] uppercase tracking-wide ${tone}`}
    >
      <span className="h-1.5 w-1.5 rounded-full bg-current" />
      {isSentBack
        ? "Sent back"
        : status === "DRAFT" && withdrawn
          ? "Withdrawn"
          : STATUS_LABELS[status] ?? status}
    </span>
  );
}

const Mono = ({ children, className = "" }: { children: React.ReactNode; className?: string }) => (
  <span className={`font-plexmono text-[12.5px] tabular-nums ${className}`}>{children}</span>
);

function CaseLabel({ caseNumber, caseTitle }: { caseNumber: string | null; caseTitle: string | null }) {
  return (
    <p className="grid gap-0.5">
      <span className="max-w-52 truncate">{caseTitle || "—"}</span>
      {caseNumber ? (
        <span className="font-plexmono text-xs text-muted-foreground">{caseNumber}</span>
      ) : null}
    </p>
  );
}

type Kind = "time" | "expense";

/** Buttons from the record's availableActions, each behind a confirmation or reason. */
function WorkActions({
  kind,
  record,
  onEdit,
}: {
  kind: Kind;
  record: TimeEntry | Expense;
  onEdit: () => void;
}) {
  const [dialog, setDialog] = useState<"submit" | "approve" | "reject" | "delete" | null>(null);
  const me = useAuthStore((s) => s.user?.id);
  const submitTime = useSubmitTime();
  const submitExpense = useSubmitExpense();
  const approveTime = useApproveTime();
  const approveExpense = useApproveExpense();
  const rejectTime = useRejectTime();
  const rejectExpense = useRejectExpense();
  const deleteTime = useDeleteTime();
  const deleteExpense = useDeleteExpense();
  const actions = record.availableActions ?? [];
  if (!actions.length) return null;

  const isTime = kind === "time";
  const noun = isTime ? "time" : "expense";
  const mine = record.userId === me;
  const what = isTime
    ? `${formatDuration((record as TimeEntry).durationMinutes)} on ${formatCalendarDate(record.entryDate)}`
    : `${formatMoney((record as Expense).amount, record.currency)} on ${formatCalendarDate(record.entryDate)}`;
  // The author can REJECT their own submitted item: for them it means "withdraw".
  const withdrawing = mine && record.status === "SUBMITTED";

  return (
    <div className="flex justify-end gap-1.5" onClick={(e) => e.stopPropagation()}>
      {actions.includes("EDIT") ? (
        <Button variant="outline" size="xs" onClick={onEdit}>
          Edit
        </Button>
      ) : null}
      {actions.includes("SUBMIT") ? (
        <Button variant="outline" size="xs" onClick={() => setDialog("submit")}>
          Submit
        </Button>
      ) : null}
      {actions.includes("APPROVE") ? (
        <Button variant="outline" size="xs" className={GOOD} onClick={() => setDialog("approve")}>
          Approve
        </Button>
      ) : null}
      {actions.includes("REJECT") ? (
        <Button variant="outline" size="xs" className={DANGER} onClick={() => setDialog("reject")}>
          {withdrawing ? "Withdraw" : "Send back"}
        </Button>
      ) : null}
      {actions.includes("DELETE") ? (
        <Button variant="outline" size="xs" className={DANGER} onClick={() => setDialog("delete")}>
          Delete
        </Button>
      ) : null}

      <ConfirmDialog
        open={dialog === "submit"}
        onOpenChange={(o) => !o && setDialog(null)}
        title={`Submit ${noun}`}
        description={`Sends ${what} to the case's approvers. You can't edit it while it's waiting.`}
        confirmLabel="Submit"
        pendingLabel="Submitting..."
        isPending={submitTime.isPending || submitExpense.isPending}
        onConfirm={async () => {
          await (isTime ? submitTime : submitExpense).mutateAsync(record.id);
          toast.success("Submitted for approval");
        }}
      />
      <ConfirmDialog
        open={dialog === "approve"}
        onOpenChange={(o) => !o && setDialog(null)}
        title={`Approve ${noun}`}
        description={`Approves ${record.userName ?? "the"}'s ${what}${
          (isTime ? (record as TimeEntry).isBillable : (record as Expense).billable)
            ? ". It's billable, so it goes on the case's next invoice."
            : "."
        }`}
        confirmLabel="Approve"
        pendingLabel="Approving..."
        isPending={approveTime.isPending || approveExpense.isPending}
        onConfirm={async () => {
          await (isTime ? approveTime : approveExpense).mutateAsync(record.id);
          toast.success("Approved");
        }}
      />
      {dialog === "reject" ? (
        <NoteDialog
          open
          onOpenChange={(o) => !o && setDialog(null)}
          title={withdrawing ? `Withdraw ${noun}` : `Send ${noun} back`}
          description={
            withdrawing
              ? `Takes ${what} back to a draft so you can change it.`
              : `Returns ${what} to ${record.userName ?? "its author"} as a draft, with your reason.`
          }
          label="Reason"
          required
          confirmLabel={withdrawing ? "Withdraw" : "Send back"}
          pendingLabel="Saving..."
          danger={!withdrawing}
          isPending={rejectTime.isPending || rejectExpense.isPending}
          onConfirm={async (reason) => {
            await (isTime ? rejectTime : rejectExpense).mutateAsync({ id: record.id, reason: reason! });
            toast.success(withdrawing ? "Withdrawn to draft" : "Sent back");
          }}
        />
      ) : null}
      <ConfirmDialog
        open={dialog === "delete"}
        onOpenChange={(o) => !o && setDialog(null)}
        title={`Delete ${noun}`}
        description={`Deletes the draft ${what}. This can't be undone.`}
        confirmLabel="Delete"
        pendingLabel="Deleting..."
        danger
        isPending={deleteTime.isPending || deleteExpense.isPending}
        onConfirm={async () => {
          await (isTime ? deleteTime : deleteExpense).mutateAsync(record.id);
          toast.success("Deleted");
        }}
      />
    </div>
  );
}

function StatusCell({ record }: { record: TimeEntry | Expense }) {
  return (
    <div className="grid gap-1">
      <WorkStatusBadge
        status={record.status}
        sentBack={Boolean(record.rejectedAt)}
        withdrawn={Boolean(record.rejectedAt) && record.rejectedBy === record.userId}
      />
      {record.status === "DRAFT" && record.rejectionReason ? (
        <span className="max-w-44 text-[11px] leading-snug text-lc-stamp">{record.rejectionReason}</span>
      ) : null}
      {record.status === "BILLED" && record.invoiceNumber ? (
        <span className="font-plexmono text-[11px] text-muted-foreground">{record.invoiceNumber}</span>
      ) : null}
    </div>
  );
}

// ─── Columns ───────────────────────────────────────────────────────────────

/** Where the rate came from, when it isn't the entry's own. */
const RATE_SOURCE_NOTE: Partial<Record<TimeEntry["rateSource"], string>> = {
  CASE_POLICY: " · case rate",
  USER_DEFAULT: " · person's rate",
  FIRM_DEFAULT: " · firm rate",
};

function timeColumns(
  scope: WorkScope,
  onEdit: (e: TimeEntry) => void,
): Array<TableColumnDef<TimeEntry>> {
  const cols: Array<TableColumnDef<TimeEntry>> = [
    {
      accessorKey: "entryDate",
      header: "Date",
      cell: (row) => formatCalendarDate(row.getValue<string>()),
    },
    {
      accessorKey: "description",
      header: "Work",
      cell: ({ row }) => (
        <span className="line-clamp-2 max-w-72">{row.original.description}</span>
      ),
    },
    {
      accessorKey: "durationMinutes",
      header: "Time",
      cell: ({ row }) => <Mono>{formatDuration(row.original.durationMinutes)}</Mono>,
    },
    {
      id: "value",
      header: "Value",
      cell: ({ row }) => {
        const t = row.original;
        if (!t.isBillable) return <span className="text-xs text-muted-foreground">Not billable</span>;
        // Unpriced billable time blocks "include time" when invoicing; flag it here.
        if (t.rateSource === "NONE")
          return (
            <span className="inline-flex items-center gap-1 text-xs text-lc-stamp">
              <RiAlertLine className="size-3.5" />
              No rate
            </span>
          );
        return (
          <p className="grid gap-0.5">
            <Mono>{formatMoney(t.effectiveAmount, t.currency)}</Mono>
            <span className="font-plexmono text-[11px] text-muted-foreground">
              {formatMoney(t.effectiveRate, t.currency)}/h
              {RATE_SOURCE_NOTE[t.rateSource] ?? ""}
            </span>
          </p>
        );
      },
    },
    { id: "status", header: "Status", cell: ({ row }) => <StatusCell record={row.original} /> },
    {
      id: "actions",
      header: "",
      cell: ({ row }) => (
        <WorkActions kind="time" record={row.original} onEdit={() => onEdit(row.original)} />
      ),
    },
  ];
  if (scope.kind !== "mine") {
    cols.splice(1, 0, {
      accessorKey: "userName",
      header: "By",
      cell: (row) => row.getValue<string | null>() || "—",
    });
  }
  if (scope.kind !== "case") {
    cols.splice(1, 0, {
      accessorKey: "caseTitle",
      header: "Case",
      cell: ({ row }) => (
        <CaseLabel caseNumber={row.original.caseNumber} caseTitle={row.original.caseTitle} />
      ),
    });
  }
  return cols;
}

function ReceiptCell({ expense }: { expense: Expense }) {
  const download = useDownloadReceipt();
  const remove = useRemoveReceipt();
  const [confirm, setConfirm] = useState(false);
  if (!expense.receiptDocumentId) return <span className="text-xs text-muted-foreground">—</span>;
  return (
    <div className="flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
      <Button
        variant="ghost"
        size="xs"
        disabled={download.isPending}
        onClick={() => download.mutate(expense.receiptDocumentId!)}
      >
        <RiAttachment2 className="size-3.5" />
        {download.isPending ? "…" : "Receipt"}
      </Button>
      {expense.availableActions?.includes("EDIT") ? (
        <>
          <Button variant="ghost" size="xs" className="text-muted-foreground" onClick={() => setConfirm(true)}>
            Remove
          </Button>
          <ConfirmDialog
            open={confirm}
            onOpenChange={setConfirm}
            title="Remove receipt"
            description="Unlinks the receipt from this expense."
            confirmLabel="Remove"
            pendingLabel="Removing..."
            danger
            isPending={remove.isPending}
            onConfirm={async () => {
              await remove.mutateAsync(expense.id);
              toast.success("Receipt removed");
            }}
          />
        </>
      ) : null}
    </div>
  );
}

function expenseColumns(
  scope: WorkScope,
  onEdit: (e: Expense) => void,
): Array<TableColumnDef<Expense>> {
  const cols: Array<TableColumnDef<Expense>> = [
    {
      accessorKey: "entryDate",
      header: "Date",
      cell: (row) => formatCalendarDate(row.getValue<string | null>()),
    },
    {
      accessorKey: "description",
      header: "Expense",
      cell: ({ row }) => (
        <p className="grid max-w-64 gap-0.5">
          <span className="line-clamp-2">{row.original.description || "—"}</span>
          <span className="text-xs text-muted-foreground">
            {row.original.category ? EXPENSE_CATEGORY_LABELS[row.original.category] : "—"}
            {row.original.billable === false ? " · not billable" : ""}
          </span>
        </p>
      ),
    },
    {
      accessorKey: "amount",
      header: "Amount",
      cell: ({ row }) => <Mono>{formatMoney(row.original.amount, row.original.currency)}</Mono>,
    },
    { id: "receipt", header: "Receipt", cell: ({ row }) => <ReceiptCell expense={row.original} /> },
    { id: "status", header: "Status", cell: ({ row }) => <StatusCell record={row.original} /> },
    {
      id: "actions",
      header: "",
      cell: ({ row }) => (
        <WorkActions kind="expense" record={row.original} onEdit={() => onEdit(row.original)} />
      ),
    },
  ];
  if (scope.kind !== "mine") {
    cols.splice(1, 0, {
      accessorKey: "userName",
      header: "By",
      cell: (row) => row.getValue<string | null>() || "—",
    });
  }
  if (scope.kind !== "case") {
    cols.splice(1, 0, {
      accessorKey: "caseTitle",
      header: "Case",
      cell: ({ row }) => (
        <CaseLabel caseNumber={row.original.caseNumber} caseTitle={row.original.caseTitle} />
      ),
    });
  }
  return cols;
}

// ─── Tables ────────────────────────────────────────────────────────────────

/** Filters shared by both tables; approval queues have no status (they're all submitted). */
function useWorkFilters(scope: WorkScope) {
  const [pageNumber, setPageNumber] = useState(0);
  const [pageSize, setPageSize] = useState(20);
  const [statuses, setStatuses] = useState<string[]>([]);
  const [caseId, setCaseId] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [sort, setSort] = useState("");
  const reset = <T,>(set: (v: T) => void) => (v: T) => {
    set(v);
    setPageNumber(0);
  };
  const [sortField, direction] = (sort || "entryDate:desc").split(":") as [
    "entryDate" | "amount",
    "asc" | "desc",
  ];
  const firm = scope.kind === "firm" ? scope : null;
  const params: WorkParams = {
    userId: firm?.userId,
    status: scope.kind !== "approvals" && statuses.length ? (statuses as WorkStatus[]) : undefined,
    caseId: scope.kind === "case" ? undefined : caseId || undefined,
    from: from || undefined,
    to: to || undefined,
    sort: sortField,
    direction,
    page: pageNumber,
    size: pageSize,
  };
  const fields: FilterField[] = [
    ...(scope.kind !== "approvals"
      ? [
          {
            key: "status",
            label: "Status",
            type: "multi-select" as const,
            value: statuses,
            onChange: reset(setStatuses),
            options: WORK_STATUSES.map((s) => ({ value: s, label: STATUS_LABELS[s] })),
          },
        ]
      : []),
    {
      key: "sort",
      label: "Sort",
      type: "select",
      value: sort,
      onChange: reset(setSort),
      options: [
        { value: "entryDate:desc", label: "Newest first" },
        { value: "entryDate:asc", label: "Oldest first" },
        { value: "amount:desc", label: "Largest first" },
      ],
    },
  ];
  const toolbar = (
    <>
      <Filters fields={fields} />
      {scope.kind !== "case" ? (
        <div className="w-60">
          <CasePicker value={caseId} onChange={reset(setCaseId)} placeholder="Filter by case" clearable />
        </div>
      ) : null}
      <div className="flex items-center gap-1.5">
        <Input type="date" aria-label="From" className="w-38" value={from} onChange={(e) => reset(setFrom)(e.target.value)} />
        <span className="text-xs text-muted-foreground">to</span>
        <Input type="date" aria-label="To" className="w-38" value={to} onChange={(e) => reset(setTo)(e.target.value)} />
      </div>
    </>
  );
  const pagination = (total: number) => ({
    pageNumber,
    pageSize,
    onPageChange: setPageNumber,
    onPageSizeChange: setPageSize,
    totalItems: total,
  });
  return { params, toolbar, pagination };
}

export function TimeTable({
  scope,
  action,
}: {
  scope: WorkScope;
  /** A button for the toolbar's right edge, e.g. "Log time". */
  action?: React.ReactNode;
}) {
  const { params, toolbar, pagination } = useWorkFilters(scope);
  const [editing, setEditing] = useState<TimeEntry | null>(null);
  const mine = useMyTime(params, scope.kind === "mine");
  const awaiting = useTimeAwaitingApproval(params, scope.kind === "approvals");
  const onCase = useCaseTime({ ...params, caseId: scope.kind === "case" ? scope.caseId : "" });
  const all = useAllTime(
    {
      ...params,
      rateSource: scope.kind === "firm" && scope.unpricedOnly ? ["NONE"] : undefined,
    },
    scope.kind === "firm",
  );
  const { data, isLoading } =
    scope.kind === "mine"
      ? mine
      : scope.kind === "approvals"
        ? awaiting
        : scope.kind === "firm"
          ? all
          : onCase;

  return (
    <div className="grid gap-3">
      <section className="flex flex-wrap items-center gap-2">
        {toolbar}
        {action ? <div className="ml-auto">{action}</div> : null}
      </section>
      <DataTable
        data={data?.data ?? []}
        columns={timeColumns(scope, setEditing)}
        loading={isLoading}
        emptyComponent={
          <AppEmpty
            title={scope.kind === "approvals" ? "Nothing to approve" : "No time"}
            description={
              scope.kind === "approvals"
                ? "No submitted time is waiting for you."
                : "No time logged for these filters."
            }
          />
        }
        pagination={pagination(data?.pagination?.total ?? 0)}
      />
      {editing ? (
        <TimeDialog key={editing.id} entry={editing} open onOpenChange={(o) => !o && setEditing(null)} />
      ) : null}
    </div>
  );
}

export function ExpenseTable({
  scope,
  action,
}: {
  scope: WorkScope;
  action?: React.ReactNode;
}) {
  const { params, toolbar, pagination } = useWorkFilters(scope);
  const [editing, setEditing] = useState<Expense | null>(null);
  const mine = useMyExpenses(params, scope.kind === "mine");
  const awaiting = useExpensesAwaitingApproval(params, scope.kind === "approvals");
  const onCase = useCaseExpenses({ ...params, caseId: scope.kind === "case" ? scope.caseId : "" });
  const all = useAllExpenses(params, scope.kind === "firm");
  const { data, isLoading } =
    scope.kind === "mine"
      ? mine
      : scope.kind === "approvals"
        ? awaiting
        : scope.kind === "firm"
          ? all
          : onCase;

  return (
    <div className="grid gap-3">
      <section className="flex flex-wrap items-center gap-2">
        {toolbar}
        {action ? <div className="ml-auto">{action}</div> : null}
      </section>
      <DataTable
        data={data?.data ?? []}
        columns={expenseColumns(scope, setEditing)}
        loading={isLoading}
        emptyComponent={
          <AppEmpty
            title={scope.kind === "approvals" ? "Nothing to approve" : "No expenses"}
            description={
              scope.kind === "approvals"
                ? "No submitted expenses are waiting for you."
                : "No expenses for these filters."
            }
          />
        }
        pagination={pagination(data?.pagination?.total ?? 0)}
      />
      {editing ? (
        <ExpenseDialog key={editing.id} expense={editing} open onOpenChange={(o) => !o && setEditing(null)} />
      ) : null}
    </div>
  );
}
