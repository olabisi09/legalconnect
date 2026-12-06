import type {
  CreditNoteStatus,
  InvoiceStatus,
  WriteOffStatus,
} from "@/types/billing";

// lc-* themed, matching Hearings and Events.
const POSITIVE = "bg-lc-ledger-pale text-lc-ledger";
const NEGATIVE = "bg-lc-stamp/12 text-lc-stamp";
const NEUTRAL = "bg-secondary text-secondary-foreground";
const PENDING = "bg-primary/10 text-primary";

const INVOICE_STATUS_STYLES: Record<InvoiceStatus, string> = {
  DRAFT: NEUTRAL,
  REVIEW: PENDING,
  APPROVED: PENDING,
  SENT: PENDING,
  PARTIALLY_PAID: PENDING,
  PAID: POSITIVE,
  OVERDUE: NEGATIVE,
  CANCELLED: NEUTRAL,
  VOIDED: NEUTRAL,
  CREDITED: NEUTRAL,
  CREDIT_MEMO_ISSUED: NEUTRAL,
  IN_DISPUTE: NEGATIVE,
  IN_COLLECTION: NEGATIVE,
  WRITTEN_OFF: NEUTRAL,
  REFUNDED: NEUTRAL,
};

export const INVOICE_STATUS_LABELS: Record<InvoiceStatus, string> = {
  DRAFT: "Draft",
  REVIEW: "In review",
  APPROVED: "Approved",
  SENT: "Sent",
  PARTIALLY_PAID: "Part paid",
  PAID: "Paid",
  OVERDUE: "Overdue",
  CANCELLED: "Cancelled",
  VOIDED: "Voided",
  CREDITED: "Credited",
  CREDIT_MEMO_ISSUED: "Credit memo",
  IN_DISPUTE: "In dispute",
  IN_COLLECTION: "In collection",
  WRITTEN_OFF: "Written off",
  REFUNDED: "Refunded",
};

const CREDIT_NOTE_STATUS_STYLES: Record<CreditNoteStatus, string> = {
  DRAFT: NEUTRAL,
  ISSUED: PENDING,
  APPLIED: POSITIVE,
  VOIDED: NEUTRAL,
  CANCELLED: NEUTRAL,
};

function Pill({ className, label }: { className: string; label: string }) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 font-plexmono text-[10px] uppercase tracking-wide ${className}`}
    >
      <span className="h-1.5 w-1.5 rounded-full bg-current" />
      {label}
    </span>
  );
}

export function InvoiceStatusBadge({ value }: { value: InvoiceStatus }) {
  return (
    <Pill
      className={INVOICE_STATUS_STYLES[value] ?? NEUTRAL}
      label={INVOICE_STATUS_LABELS[value] ?? value.replaceAll("_", " ")}
    />
  );
}

export function CreditNoteStatusBadge({ value }: { value: CreditNoteStatus }) {
  return (
    <Pill
      className={CREDIT_NOTE_STATUS_STYLES[value] ?? NEUTRAL}
      label={value.replaceAll("_", " ")}
    />
  );
}

const WRITE_OFF_STATUS_STYLES: Record<WriteOffStatus, string> = {
  PENDING: PENDING,
  APPROVED: PENDING,
  APPLIED: POSITIVE,
  REVERSED: NEUTRAL,
  REJECTED: NEUTRAL,
};

export const WRITE_OFF_STATUS_LABELS: Record<WriteOffStatus, string> = {
  PENDING: "Pending",
  APPROVED: "Approved",
  APPLIED: "Applied",
  REVERSED: "Reversed",
  REJECTED: "Rejected",
};

export function WriteOffStatusBadge({ value }: { value: WriteOffStatus }) {
  return (
    <Pill
      className={WRITE_OFF_STATUS_STYLES[value] ?? NEUTRAL}
      label={WRITE_OFF_STATUS_LABELS[value] ?? value}
    />
  );
}
