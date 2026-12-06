"use client";

import { useState } from "react";
import { toast } from "sonner";
import { DataTable } from "@/components/data-table";
import { Filters, type FilterField } from "@/components/filters";
import { AppEmpty } from "@/components/app-empty";
import { Button } from "@/components/ui/button";
import {
  useApplyCreditNote,
  useApproveCreditNote,
  useCancelCreditNote,
  useCreditNotes,
  useVoidCreditNote,
} from "@/hooks/features/use-billing";
import { usePermission } from "@/hooks/use-permission";
import { P } from "@/lib/permissions";
import { capitalize } from "@/lib/utils";
import { CasePicker } from "@/app/(dashboard)/hearings/_components/case-picker";
import {
  CREDIT_NOTE_STATUSES,
  type CreditNote,
  type CreditNoteStatus,
} from "@/types/billing";
import { creditNoteColumns } from "./billing-columns";
import { ConfirmDialog } from "./invoice-dialogs";
import type { TableColumnDef } from "@/components/data-table-features";

type Step = "approve" | "apply" | "cancel" | "void";

const STEP_COPY: Record<
  Step,
  {
    title: string;
    description: string;
    confirm: string;
    pending: string;
    done: string;
    danger?: boolean;
  }
> = {
  approve: {
    title: "Approve credit note",
    description: "Issues the credit note so it can be applied to its invoice.",
    confirm: "Approve",
    pending: "Approving...",
    done: "Credit note issued",
  },
  apply: {
    title: "Apply credit note",
    description:
      "Takes the credit off what the client owes on the invoice. The invoice must have been sent.",
    confirm: "Apply credit",
    pending: "Applying...",
    done: "Credit applied",
  },
  cancel: {
    title: "Cancel credit note",
    description: "The draft is cancelled and can't be used. This is final.",
    confirm: "Cancel note",
    pending: "Cancelling...",
    done: "Credit note cancelled",
    danger: true,
  },
  void: {
    title: "Void credit note",
    description: "The issued note is voided and can't be applied. This is final.",
    confirm: "Void note",
    pending: "Voiding...",
    done: "Credit note voided",
    danger: true,
  },
};

/** Which steps a credit note can take next (DRAFT → ISSUED → APPLIED, with cancel/void off-ramps). */
const STEPS_BY_STATUS: Partial<Record<CreditNoteStatus, Step[]>> = {
  DRAFT: ["approve", "cancel"],
  ISSUED: ["apply", "void"],
};

export function CreditNotesTab({ caseId: fixedCaseId }: { caseId?: string }) {
  const [pageNumber, setPageNumber] = useState(0);
  const [pageSize, setPageSize] = useState(20);
  const [statuses, setStatuses] = useState<string[]>([]);
  const [caseId, setCaseId] = useState("");
  const [pending, setPending] = useState<{ note: CreditNote; step: Step } | null>(
    null,
  );
  const { has } = usePermission();
  // Every credit-note step needs BILLING:CREDIT (plus access to the invoice's case).
  const canAct = has(P.BILLING_CREDIT);

  const { data, isLoading } = useCreditNotes({
    status: statuses.length ? (statuses as CreditNoteStatus[]) : undefined,
    caseId: fixedCaseId ?? (caseId || undefined),
    page: pageNumber,
    size: pageSize,
  });

  const approve = useApproveCreditNote();
  const apply = useApplyCreditNote();
  const cancel = useCancelCreditNote();
  const voidNote = useVoidCreditNote();
  const mutations = { approve, apply, cancel, void: voidNote };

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
      options: CREDIT_NOTE_STATUSES.map((s) => ({
        value: s,
        label: capitalize(s.toLowerCase()),
      })),
    },
  ];

  const columns: Array<TableColumnDef<CreditNote>> = [
    ...creditNoteColumns,
    {
      id: "actions",
      header: "",
      cell: ({ row }) => {
        const steps = STEPS_BY_STATUS[row.original.status] ?? [];
        if (!canAct || !steps.length) return null;
        return (
          <div className="flex justify-end gap-1.5">
            {steps.map((step) => (
              <Button
                key={step}
                variant="outline"
                size="xs"
                className={
                  STEP_COPY[step].danger
                    ? "border-lc-stamp/40 text-lc-stamp hover:bg-lc-stamp/10"
                    : ""
                }
                onClick={(e) => {
                  e.stopPropagation();
                  setPending({ note: row.original, step });
                }}
              >
                {capitalize(step)}
              </Button>
            ))}
          </div>
        );
      },
    },
  ];

  const step = pending?.step;
  const mutation = step ? mutations[step] : null;

  return (
    <div className="grid gap-4">
      <section className="flex flex-wrap items-center gap-2">
        <Filters fields={filterFields} />
        {!fixedCaseId ? (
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
        ) : null}
      </section>

      <DataTable
        data={data?.data ?? []}
        columns={columns}
        loading={isLoading}
        emptyComponent={
          <AppEmpty
            title="No credit notes"
            description="Create one from a sent invoice's Credit note button."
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

      {pending && step && mutation ? (
        <ConfirmDialog
          open
          onOpenChange={(o) => !o && setPending(null)}
          title={STEP_COPY[step].title}
          description={`${pending.note.creditNoteNumber} · ${pending.note.amount.toFixed(2)} against ${pending.note.invoiceNumber ?? "its invoice"}. ${STEP_COPY[step].description}`}
          confirmLabel={STEP_COPY[step].confirm}
          pendingLabel={STEP_COPY[step].pending}
          danger={STEP_COPY[step].danger}
          isPending={mutation.isPending}
          onConfirm={async () => {
            await mutation.mutateAsync(pending.note.id);
            toast.success(STEP_COPY[step].done);
          }}
        />
      ) : null}
    </div>
  );
}
