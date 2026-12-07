"use client";

import { useState } from "react";
import { toast } from "sonner";
import { AppEmpty } from "@/components/app-empty";
import { DataTable } from "@/components/data-table";
import type { TableColumnDef } from "@/components/data-table-features";
import { Filters, type FilterField } from "@/components/filters";
import { Button } from "@/components/ui/button";
import {
  useApplyWriteOff,
  useApproveWriteOff,
  useRejectWriteOff,
  useWriteOffs,
} from "@/hooks/features/use-billing";
import { formatCalendarDate, formatMoney } from "@/lib/formatter";
import { CasePicker } from "@/app/(dashboard)/hearings/_components/case-picker";
import {
  type WriteOff,
  type WriteOffAction,
  WRITE_OFF_STATUSES,
  type WriteOffStatus,
} from "@/types/billing";
import { WRITE_OFF_STATUS_LABELS, WriteOffStatusBadge } from "./billing-badges";
import { ConfirmDialog } from "./invoice-dialogs";

const ACTION_COPY: Record<
  WriteOffAction,
  {
    button: string;
    title: string;
    description: (w: WriteOff) => string;
    confirm: string;
    pending: string;
    done: string;
    tone: "primary" | "positive" | "danger";
  }
> = {
  APPROVE: {
    button: "Approve",
    title: "Approve write-off",
    description: (w) =>
      `Approves writing off ${money(w)} on ${w.invoiceNumber ?? "the invoice"}. It comes off the invoice once it's applied.`,
    confirm: "Approve",
    pending: "Approving...",
    done: "Write-off approved",
    tone: "primary",
  },
  APPLY: {
    button: "Apply",
    title: "Apply write-off",
    description: (w) =>
      `Takes ${money(w)} off what's owed on ${w.invoiceNumber ?? "the invoice"}. If nothing is left, the invoice closes as written off. This is final.`,
    confirm: "Apply write-off",
    pending: "Applying...",
    done: "Write-off applied",
    tone: "positive",
  },
  REJECT: {
    button: "Reject",
    title: "Reject write-off",
    description: (w) =>
      `The ${money(w)} write-off on ${w.invoiceNumber ?? "the invoice"} won't go ahead. If you requested it, this withdraws it. This is final.`,
    confirm: "Reject",
    pending: "Rejecting...",
    done: "Write-off rejected",
    tone: "danger",
  },
};

/** Approve and apply come first; reject last, as the way out. */
const ACTION_ORDER: WriteOffAction[] = ["APPROVE", "APPLY", "REJECT"];

const TONE_CLASS = {
  primary: "",
  positive: "border-lc-ledger/40 text-lc-ledger hover:bg-lc-ledger/10",
  danger: "border-lc-stamp/40 text-lc-stamp hover:bg-lc-stamp/10",
};

function money(w: WriteOff) {
  return formatMoney(w.amount, w.currency);
}

/** Who did what last, e.g. "Approved by Musa Ibrahim · 6 Dec 2026". */
function lastStep(w: WriteOff) {
  const step = (label: string, name: string | null, at: string | null) =>
    `${label}${name ? ` by ${name}` : ""}${at ? ` · ${formatCalendarDate(at)}` : ""}`;
  if (w.status === "APPLIED") return step("Applied", w.appliedByName, w.appliedAt);
  if (w.status === "REJECTED") return step("Rejected", w.rejectedByName, w.rejectedAt);
  if (w.status === "APPROVED") return step("Approved", w.approvedByName, w.approvedAt);
  return step("Requested", w.requestedByName, w.createdAt);
}

/** The buttons the backend allows for this write-off, each behind a confirmation. */
export function WriteOffActions({
  writeOff,
  size = "xs",
}: {
  writeOff: WriteOff;
  size?: "xs" | "sm";
}) {
  const [pending, setPending] = useState<WriteOffAction | null>(null);
  const approve = useApproveWriteOff();
  const apply = useApplyWriteOff();
  const reject = useRejectWriteOff();
  const mutations = { APPROVE: approve, APPLY: apply, REJECT: reject };

  const actions = ACTION_ORDER.filter((a) =>
    writeOff.availableActions?.includes(a),
  );
  if (!actions.length) return null;

  const copy = pending ? ACTION_COPY[pending] : null;
  const mutation = pending ? mutations[pending] : null;

  return (
    <>
      <div className="flex justify-end gap-1.5">
        {actions.map((a) => (
          <Button
            key={a}
            variant="outline"
            size={size}
            className={TONE_CLASS[ACTION_COPY[a].tone]}
            onClick={(e) => {
              e.stopPropagation();
              setPending(a);
            }}
          >
            {ACTION_COPY[a].button}
          </Button>
        ))}
      </div>
      {pending && copy && mutation ? (
        <ConfirmDialog
          open
          onOpenChange={(o) => !o && setPending(null)}
          title={copy.title}
          description={copy.description(writeOff)}
          confirmLabel={copy.confirm}
          pendingLabel={copy.pending}
          danger={copy.tone === "danger"}
          isPending={mutation.isPending}
          onConfirm={async () => {
            await mutation.mutateAsync(writeOff.id);
            toast.success(copy.done);
          }}
        />
      ) : null}
    </>
  );
}

/** Total of applied write-offs: what has actually come off the invoice. */
export function appliedTotal(writeOffs: WriteOff[] | undefined) {
  return (writeOffs ?? [])
    .filter((w) => w.status === "APPLIED")
    .reduce((sum, w) => sum + w.amount, 0);
}

/** The invoice's write-offs, for its drawer. Renders nothing when there are none. */
export function InvoiceWriteOffs({ writeOffs }: { writeOffs: WriteOff[] }) {
  if (!writeOffs.length) return null;
  return (
    <ul className="divide-y divide-border">
      {writeOffs.map((w) => (
        <li key={w.id} className="grid gap-2 py-3">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <WriteOffStatusBadge value={w.status} />
                <span className="font-plexmono text-[13px] tabular-nums">
                  {money(w)}
                </span>
              </div>
              <p className="mt-1.5 text-[13px] leading-snug">{w.reason}</p>
              <p className="mt-0.5 font-plexmono text-[11px] text-muted-foreground">
                {lastStep(w)}
              </p>
            </div>
            <WriteOffActions writeOff={w} />
          </div>
        </li>
      ))}
    </ul>
  );
}

const writeOffColumns: Array<TableColumnDef<WriteOff>> = [
  {
    accessorKey: "invoiceNumber",
    header: "Invoice",
    cell: (row) => (
      <span className="font-plexmono text-[12.5px]">
        {row.getValue<string | null>() || "—"}
      </span>
    ),
  },
  {
    accessorKey: "caseTitle",
    header: "Case",
    cell: ({ row }) => (
      <p className="grid gap-0.5">
        <span className="max-w-56 truncate">{row.original.caseTitle || "—"}</span>
        {row.original.caseNumber ? (
          <span className="font-plexmono text-xs text-muted-foreground">
            {row.original.caseNumber}
          </span>
        ) : null}
      </p>
    ),
  },
  {
    accessorKey: "status",
    header: "Status",
    cell: (row) => (
      <WriteOffStatusBadge value={row.getValue<WriteOffStatus>()} />
    ),
  },
  {
    accessorKey: "amount",
    header: "Amount",
    cell: ({ row }) => (
      <span className="font-plexmono text-[12.5px] tabular-nums">
        {money(row.original)}
      </span>
    ),
  },
  {
    accessorKey: "reason",
    header: "Reason",
    cell: (row) => (
      <span className="line-clamp-2 max-w-64">{row.getValue<string>()}</span>
    ),
  },
  {
    id: "progress",
    header: "Last step",
    cell: ({ row }) => (
      <span className="text-xs text-muted-foreground">
        {lastStep(row.original)}
      </span>
    ),
  },
  {
    id: "actions",
    header: "",
    cell: ({ row }) => <WriteOffActions writeOff={row.original} />,
  },
];

/** Firm-wide (or own cases') write-offs, so approvers find pending ones in one place. */
export function WriteOffsTab() {
  const [pageNumber, setPageNumber] = useState(0);
  const [pageSize, setPageSize] = useState(20);
  const [statuses, setStatuses] = useState<string[]>([]);
  const [caseId, setCaseId] = useState("");

  const { data, isLoading } = useWriteOffs({
    status: statuses.length ? (statuses as WriteOffStatus[]) : undefined,
    caseId: caseId || undefined,
    page: pageNumber,
    size: pageSize,
  });

  const filterFields: FilterField[] = [
    {
      key: "status",
      label: "Status",
      type: "multi-select",
      value: statuses,
      onChange: (v) => {
        setStatuses(v);
        setPageNumber(0);
      },
      // REVERSED isn't offered by the backend, so there's nothing to filter for.
      options: WRITE_OFF_STATUSES.filter((s) => s !== "REVERSED").map((s) => ({
        value: s,
        label: WRITE_OFF_STATUS_LABELS[s],
      })),
    },
  ];

  return (
    <div className="grid gap-4">
      <section className="flex flex-wrap items-center gap-2">
        <Filters fields={filterFields} />
        <div className="w-64">
          <CasePicker
            value={caseId}
            onChange={(v) => {
              setCaseId(v);
              setPageNumber(0);
            }}
            placeholder="Filter by case"
            clearable
          />
        </div>
      </section>

      <DataTable
        data={data?.data ?? []}
        columns={writeOffColumns}
        loading={isLoading}
        emptyComponent={
          <AppEmpty
            title="No write-offs"
            description="Start one from an invoice's Write off button."
          />
        }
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
