import type { SharedParams } from "./shared";

// Backend: com.legalconnect.billing.model.InvoiceStatus
export const INVOICE_STATUSES = [
  "DRAFT",
  "REVIEW",
  "APPROVED",
  "SENT",
  "PARTIALLY_PAID",
  "PAID",
  "OVERDUE",
  "CANCELLED",
  "VOIDED",
  "CREDITED",
  "CREDIT_MEMO_ISSUED",
  "IN_DISPUTE",
  "IN_COLLECTION",
  "WRITTEN_OFF",
  "REFUNDED",
] as const;
export type InvoiceStatus = (typeof INVOICE_STATUSES)[number];

/** Worked out by the backend for the current user; drives which actions the UI shows. */
export type InvoiceAction =
  | "SUBMIT_FOR_REVIEW"
  | "APPROVE"
  | "RETURN_TO_DRAFT"
  | "SEND"
  | "RECORD_PAYMENT"
  | "CREDIT_MEMO"
  | "CANCEL"
  | "VOID"
  | "CREATE_CREDIT_NOTE"
  | "EXPORT"
  | "DOWNLOAD_PDF"
  | "EDIT"
  | "WRITE_OFF";

// Backend: com.legalconnect.common.enums.PaymentMethod
export const PAYMENT_METHODS = [
  "WIRE",
  "ACH",
  "CHECK",
  "CREDIT_CARD",
  "TRUST_TRANSFER",
] as const;
export type PaymentMethod = (typeof PAYMENT_METHODS)[number];

/**
 * Methods a person can pick in "Record payment". Paying from trust goes through
 * POST /trust/fee-transfers instead, so the trust ledger and the invoice move together;
 * the backend refuses TRUST_TRANSFER here.
 */
export const RECORDABLE_PAYMENT_METHODS = PAYMENT_METHODS.filter(
  (m) => m !== "TRUST_TRANSFER",
);

export const PAYMENT_METHOD_LABELS: Record<PaymentMethod, string> = {
  WIRE: "Bank transfer",
  ACH: "Direct debit",
  CHECK: "Cheque",
  CREDIT_CARD: "Card",
  TRUST_TRANSFER: "From trust account",
};

/** Line types a person can add by hand. Disbursements are never taxed. */
export const MANUAL_LINE_TYPES = ["FEE", "DISBURSEMENT"] as const;
export type ManualLineType = (typeof MANUAL_LINE_TYPES)[number];

export interface InvoiceLineItem {
  id: string;
  entryDate: string | null;
  description: string;
  itemType: string;
  quantity: number;
  rate: number;
  amount: number;
  /** TIME_ENTRY or EXPENSE when the line came from recorded work. */
  sourceId: string | null;
  sourceType: string | null;
  taxRate: number | null;
  taxAmount: number | null;
}

export interface Invoice {
  id: string;
  invoiceNumber: string;
  orgId: string;
  caseId: string;
  caseNumber: string | null;
  caseTitle: string | null;
  clientName: string | null;
  status: InvoiceStatus;
  lineItems: InvoiceLineItem[];
  subtotal: number;
  tax: number;
  total: number;
  amountPaid: number;
  /** Credit memos and applied credit notes so far. */
  amountCredited: number | null;
  amountDue: number;
  currency: string;
  dueDate: string | null;
  billingPeriodStart: string | null;
  billingPeriodEnd: string | null;
  notes: string | null;
  paidAt: string | null;
  sentAt: string | null;
  createdAt: string;
  createdBy: string | null;
  createdByName: string | null;
  reviewRequestedBy: string | null;
  reviewRequestedByName: string | null;
  reviewRequestedAt: string | null;
  approvedBy: string | null;
  approvedByName: string | null;
  approvedAt: string | null;
  /** Only on GET /invoices/{id}. */
  availableActions?: InvoiceAction[];
}

export type InvoiceSortField =
  | "createdAt"
  | "dueDate"
  | "total"
  | "amountDue"
  | "invoiceNumber";

export interface InvoiceParams extends Omit<SharedParams, "sort"> {
  status?: InvoiceStatus[];
  caseId?: string;
  from?: string;
  to?: string;
  dateField?: "CREATED" | "DUE";
  search?: string;
  sort?: InvoiceSortField;
}

export interface InvoiceSummary {
  currency: string;
  outstandingTotal: number;
  overdueTotal: number;
  overdueCount: number;
  awaitingReviewCount: number;
  awaitingSendCount: number;
  draftCount: number;
  collectedThisMonth: number;
}

export interface GenerateInvoicePayload {
  caseId: string;
  billingPeriodStart?: string;
  billingPeriodEnd?: string;
  includeTime?: boolean;
  includeExpenses?: boolean;
  notes?: string;
}

export interface UpdateInvoicePayload {
  notes?: string;
  dueDate?: string;
  billingPeriodStart?: string;
  billingPeriodEnd?: string;
}

export interface InvoiceLinePayload {
  description?: string;
  itemType?: string;
  quantity?: number;
  rate?: number;
  amount?: number;
  entryDate?: string;
  taxRate?: number;
}

export interface RecordPaymentPayload {
  paymentMethod: PaymentMethod;
  amount: number;
  reference?: string;
  paymentDate?: string;
  notes?: string;
}

export interface InvoiceHistoryEntry {
  id: string;
  event: "CREATED" | "STATUS_CHANGED" | "EDITED";
  fromStatus: InvoiceStatus | null;
  toStatus: InvoiceStatus | null;
  actorId: string | null;
  /** Null when the system acted, e.g. marking an invoice overdue. */
  actorName: string | null;
  reason: string | null;
  occurredAt: string;
}

export interface PaymentAllocation {
  id: string;
  invoiceId: string;
  amount: number;
  paymentReference: string | null;
  paymentDate: string | null;
  paymentMethod: string | null;
  notes: string | null;
  /** Set when the payment came from a client's trust ledger (a fee transfer). */
  trustTransactionId: string | null;
  /** Set on a negative entry that undoes an earlier payment. */
  reversalOf: string | null;
  createdAt: string;
}

export interface UnbilledWork {
  currency: string;
  time: {
    count: number;
    hours: number;
    amount: number;
    /** Above zero: generating with time included is refused until these have a rate. */
    unpricedCount: number;
    entries: {
      id: string;
      date: string;
      userId: string;
      userName: string | null;
      description: string | null;
      hours: number;
      rate: number | null;
      amount: number | null;
    }[];
  };
  expenses: {
    count: number;
    amount: number;
    entries: {
      id: string;
      date: string;
      category: string | null;
      description: string | null;
      amount: number;
    }[];
  };
}

// Backend: com.legalconnect.billing.model.CreditNoteStatus
export const CREDIT_NOTE_STATUSES = [
  "DRAFT",
  "ISSUED",
  "APPLIED",
  "VOIDED",
  "CANCELLED",
] as const;
export type CreditNoteStatus = (typeof CREDIT_NOTE_STATUSES)[number];

export interface CreditNote {
  id: string;
  invoiceId: string;
  invoiceNumber: string | null;
  caseId: string | null;
  caseNumber: string | null;
  caseTitle: string | null;
  creditNoteNumber: string;
  status: CreditNoteStatus;
  amount: number;
  remainingAmount: number;
  reason: string;
  createdAt: string;
  updatedAt: string;
}

export interface CreditNoteParams extends SharedParams {
  status?: CreditNoteStatus[];
  invoiceId?: string;
  caseId?: string;
}

export interface CreditNotePayload {
  invoiceId: string;
  amount: number;
  reason: string;
}

export const TAX_MODES = ["EXCLUSIVE", "INCLUSIVE"] as const;
export type TaxMode = (typeof TAX_MODES)[number];

export interface BillingProfile {
  id: string;
  paymentTermsDays: number | null;
  defaultHourlyRate: number | null;
  defaultCurrency: string | null;
  defaultTaxRate: number | null;
  taxMode: TaxMode | null;
  defaultTaxJurisdiction: string | null;
  invoicePrefix: string | null;
  reminderBeforeDueDays: number | null;
  reminderAfterDueDays: number | null;
  brandName: string | null;
  invoiceFooter: string | null;
  invoiceEmailMessage: string | null;
  numberingScheme: string | null;
  automaticReminders: boolean | null;
  /** Lets the firm set an hourly rate per person, between the case's and the firm's. */
  userRatesEnabled: boolean | null;
  updatedAt: string | null;
}

/** A person's own hourly rate; only people with one set are listed by the backend. */
export interface UserRate {
  userId: string;
  userName: string | null;
  hourlyRate: number | null;
  currency: string | null;
  updatedAt: string | null;
}

export type BillingProfilePayload = Partial<
  Omit<BillingProfile, "id" | "updatedAt">
>;

export const BILLING_MODELS = [
  "HOURLY",
  "FIXED_FEE",
  "CAPPED_FEE",
  "RETAINER",
] as const;
export type BillingModel = (typeof BILLING_MODELS)[number];

export const BILLING_FREQUENCIES = [
  "WEEKLY",
  "MONTHLY",
  "QUARTERLY",
  "ON_MILESTONE",
  "ON_COMPLETION",
] as const;
export type BillingFrequency = (typeof BILLING_FREQUENCIES)[number];

export interface CaseBillingPolicy {
  id: string;
  caseId: string;
  billingModel: BillingModel;
  fixedFeeAmount: number | null;
  cappedFeeAmount: number | null;
  rateCardId: string | null;
  billingFrequency: BillingFrequency | null;
  paymentTermsDays: number | null;
  hourlyRate: number | null;
  requiresTimeApproval: boolean | null;
  requiresPreBillReview: boolean | null;
  updatedAt: string | null;
}

export interface CaseBillingPolicyPayload {
  caseId: string;
  billingModel: BillingModel;
  fixedFeeAmount?: number;
  cappedFeeAmount?: number;
  billingFrequency?: BillingFrequency;
  paymentTermsDays?: number;
  hourlyRate?: number;
  requiresTimeApproval?: boolean;
  requiresPreBillReview?: boolean;
}

// Backend: com.legalconnect.billing.model.WriteOffStatus
// PENDING → APPROVED or REJECTED; APPROVED → APPLIED (only then does it come off the invoice).
export const WRITE_OFF_STATUSES = [
  "PENDING",
  "APPROVED",
  "APPLIED",
  "REVERSED",
  "REJECTED",
] as const;
export type WriteOffStatus = (typeof WRITE_OFF_STATUSES)[number];

/** Worked out by the backend for the current user; a listed action won't be refused. */
export type WriteOffAction = "APPROVE" | "REJECT" | "APPLY";

export interface WriteOff {
  id: string;
  invoiceId: string;
  invoiceNumber: string | null;
  currency: string | null;
  caseId: string | null;
  caseNumber: string | null;
  caseTitle: string | null;
  status: WriteOffStatus;
  amount: number;
  reason: string;
  requestedBy: string | null;
  requestedByName: string | null;
  approvedBy: string | null;
  approvedByName: string | null;
  approvedAt: string | null;
  appliedBy: string | null;
  appliedByName: string | null;
  appliedAt: string | null;
  rejectedBy: string | null;
  rejectedByName: string | null;
  rejectedAt: string | null;
  availableActions?: WriteOffAction[];
  createdAt: string;
  updatedAt: string;
}

export interface WriteOffParams extends Omit<SharedParams, "sort"> {
  status?: WriteOffStatus[];
  invoiceId?: string;
  caseId?: string;
  sort?: "createdAt" | "amount";
}

export interface WriteOffPayload {
  invoiceId: string;
  /** Up to what's still owed on the invoice. */
  amount: number;
  reason: string;
}
