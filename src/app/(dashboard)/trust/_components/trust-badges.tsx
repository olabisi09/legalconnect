import type {
  TrustApprovalStatus,
  TrustFundingStatus,
  TrustHoldStatus,
  TrustReconciliationStatus,
  TrustTransactionType,
} from "@/types/trust";

// Same lc-* tones as the billing badges.
const POSITIVE = "bg-lc-ledger-pale text-lc-ledger";
const NEGATIVE = "bg-lc-stamp/12 text-lc-stamp";
const NEUTRAL = "bg-secondary text-secondary-foreground";
const PENDING = "bg-primary/10 text-primary";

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

export const TRANSACTION_TYPE_LABELS: Record<TrustTransactionType, string> = {
  DEPOSIT: "Deposit",
  WITHDRAWAL: "Withdrawal",
  FEE_TRANSFER: "Paid invoice",
  TRANSFER_OUT: "Transfer out",
  TRANSFER_IN: "Transfer in",
  REVERSAL: "Reversal",
};

/** Money in reads green, money out reads red. */
export const isMoneyIn = (type: TrustTransactionType) =>
  type === "DEPOSIT" || type === "TRANSFER_IN";

export function TransactionTypeLabel({ value }: { value: TrustTransactionType }) {
  return (
    <span className="font-plexmono text-[11px] uppercase tracking-wide text-muted-foreground">
      {TRANSACTION_TYPE_LABELS[value] ?? value.replaceAll("_", " ")}
    </span>
  );
}

export const HOLD_STATUS_LABELS: Record<TrustHoldStatus, string> = {
  ACTIVE: "Held",
  RELEASE_REQUESTED: "Release asked",
  RELEASED: "Released",
};

export function HoldStatusBadge({ value }: { value: TrustHoldStatus }) {
  const tone =
    value === "RELEASED" ? NEUTRAL : value === "RELEASE_REQUESTED" ? PENDING : POSITIVE;
  return <Pill className={tone} label={HOLD_STATUS_LABELS[value] ?? value} />;
}

export const FUNDING_STATUS_LABELS: Record<TrustFundingStatus, string> = {
  OPEN: "Waiting for payment",
  PAID: "Paid",
  CANCELLED: "Cancelled",
};

export function FundingStatusBadge({ value }: { value: TrustFundingStatus }) {
  const tone = value === "PAID" ? POSITIVE : value === "OPEN" ? PENDING : NEUTRAL;
  return <Pill className={tone} label={FUNDING_STATUS_LABELS[value] ?? value} />;
}

export const APPROVAL_STATUS_LABELS: Record<TrustApprovalStatus, string> = {
  PENDING_APPROVAL: "Awaiting approval",
  APPROVED: "Approved",
  REJECTED: "Rejected",
  CANCELLED: "Cancelled",
};

export function ApprovalStatusBadge({ value }: { value: TrustApprovalStatus }) {
  const tone =
    value === "APPROVED"
      ? POSITIVE
      : value === "PENDING_APPROVAL"
        ? PENDING
        : value === "REJECTED"
          ? NEGATIVE
          : NEUTRAL;
  return <Pill className={tone} label={APPROVAL_STATUS_LABELS[value] ?? value} />;
}

export function ReconciliationStatusBadge({
  value,
}: {
  value: TrustReconciliationStatus;
}) {
  return (
    <Pill
      className={value === "BALANCED" ? POSITIVE : NEGATIVE}
      label={value === "BALANCED" ? "Balanced" : "Doesn't balance"}
    />
  );
}

export function ClosedBadge() {
  return <Pill className={NEUTRAL} label="Closed" />;
}
