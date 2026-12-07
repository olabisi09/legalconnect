import { TableColumnDef } from "@/components/data-table-features";
import { formatCalendarDate, formatMoney } from "@/lib/formatter";
import type { CreditNote, Invoice } from "@/types/billing";
import { CreditNoteStatusBadge, InvoiceStatusBadge } from "./billing-badges";

function Mono({ children }: { children: React.ReactNode }) {
  return (
    <span className="font-plexmono text-[12.5px] tabular-nums">{children}</span>
  );
}

function CaseLabel({
  caseNumber,
  caseTitle,
}: {
  caseNumber: string | null;
  caseTitle: string | null;
}) {
  return (
    <p className="grid gap-0.5">
      <span className="max-w-56 truncate">{caseTitle || "—"}</span>
      {caseNumber ? (
        <span className="font-plexmono text-xs text-muted-foreground">
          {caseNumber}
        </span>
      ) : null}
    </p>
  );
}

/** Is the invoice past its due date with money still owed? */
const isPastDue = (invoice: Invoice) =>
  !!invoice.dueDate &&
  invoice.amountDue > 0 &&
  ["SENT", "PARTIALLY_PAID", "OVERDUE"].includes(invoice.status) &&
  invoice.dueDate.slice(0, 10) < new Date().toISOString().slice(0, 10);

export const invoiceColumns: Array<TableColumnDef<Invoice>> = [
  {
    accessorKey: "invoiceNumber",
    header: "Invoice",
    cell: (row) => <Mono>{row.getValue<string>() || "—"}</Mono>,
  },
  {
    accessorKey: "caseTitle",
    header: "Case",
    cell: (row) => (
      <CaseLabel
        caseNumber={row.row.original.caseNumber}
        caseTitle={row.row.original.caseTitle}
      />
    ),
  },
  {
    accessorKey: "clientName",
    header: "Client",
    cell: (row) => row.getValue<string | null>() || "—",
  },
  {
    accessorKey: "status",
    header: "Status",
    cell: (row) => (
      <InvoiceStatusBadge value={row.getValue<Invoice["status"]>()} />
    ),
  },
  {
    accessorKey: "total",
    header: "Total",
    cell: (row) => (
      <Mono>
        {formatMoney(row.getValue<number>(), row.row.original.currency)}
      </Mono>
    ),
  },
  {
    accessorKey: "amountDue",
    header: "Due",
    cell: (row) => (
      <Mono>
        {formatMoney(row.getValue<number>(), row.row.original.currency)}
      </Mono>
    ),
  },
  {
    accessorKey: "dueDate",
    header: "Due date",
    cell: (row) => (
      <span
        className={
          isPastDue(row.row.original) ? "font-medium text-lc-stamp" : ""
        }
      >
        {formatCalendarDate(row.getValue<string | null>())}
      </span>
    ),
  },
  {
    accessorKey: "createdAt",
    header: "Created",
    cell: (row) => formatCalendarDate(row.getValue<string>()),
  },
];

/** Invoice columns without the case, for a case's own Billing tab. */
export const caseInvoiceColumns = invoiceColumns.filter(
  (c) => !("accessorKey" in c) || c.accessorKey !== "caseTitle",
);

export const creditNoteColumns: Array<TableColumnDef<CreditNote>> = [
  {
    accessorKey: "creditNoteNumber",
    header: "Credit note",
    cell: (row) => <Mono>{row.getValue<string>() || "—"}</Mono>,
  },
  {
    accessorKey: "invoiceNumber",
    header: "Invoice",
    cell: (row) => <Mono>{row.getValue<string | null>() || "—"}</Mono>,
  },
  {
    accessorKey: "caseTitle",
    header: "Case",
    cell: (row) => (
      <CaseLabel
        caseNumber={row.row.original.caseNumber}
        caseTitle={row.row.original.caseTitle}
      />
    ),
  },
  {
    accessorKey: "status",
    header: "Status",
    cell: (row) => (
      <CreditNoteStatusBadge value={row.getValue<CreditNote["status"]>()} />
    ),
  },
  {
    accessorKey: "amount",
    header: "Amount",
    cell: (row) => <Mono>{row.getValue<number>().toFixed(2)}</Mono>,
  },
  {
    accessorKey: "remainingAmount",
    header: "Remaining",
    cell: (row) => <Mono>{row.getValue<number>().toFixed(2)}</Mono>,
  },
  { accessorKey: "reason", header: "Reason" },
  {
    accessorKey: "createdAt",
    header: "Created",
    cell: (row) => formatCalendarDate(row.getValue<string>()),
  },
];
