import type { SharedParams } from "./shared";

// Backend: com.legalconnect.common.enums.TrustTransactionType (TRANSFER is never recorded).
export const TRUST_TRANSACTION_TYPES = [
  "DEPOSIT",
  "WITHDRAWAL",
  "FEE_TRANSFER",
  "TRANSFER_OUT",
  "TRANSFER_IN",
  "REVERSAL",
] as const;
export type TrustTransactionType = (typeof TRUST_TRANSACTION_TYPES)[number];

// Backend: com.legalconnect.trust.model.TrustPaymentMethod
export const TRUST_PAYMENT_METHODS = [
  "BANK_TRANSFER",
  "CHEQUE",
  "CASH",
  "CARD",
  "ONLINE",
  "OTHER",
] as const;
export type TrustPaymentMethod = (typeof TRUST_PAYMENT_METHODS)[number];

export const TRUST_PAYMENT_METHOD_LABELS: Record<TrustPaymentMethod, string> = {
  BANK_TRANSFER: "Bank transfer",
  CHEQUE: "Cheque",
  CASH: "Cash",
  CARD: "Card",
  ONLINE: "Online",
  OTHER: "Other",
};

export type TrustAccountAction =
  | "EDIT"
  | "CLOSE"
  | "REQUEST_COLLECTION"
  | "STOP_COLLECTION";
export type TrustLedgerAction =
  | "DEPOSIT"
  | "WITHDRAW"
  | "FEE_TRANSFER"
  | "TRANSFER"
  | "PLACE_HOLD"
  | "REQUEST_FUNDING"
  | "CLOSE";

export interface TrustAccount {
  id: string;
  accountName: string;
  accountNumber: string;
  accountType: string;
  bankName: string | null;
  balance: number;
  heldTotal: number | null;
  availableTotal: number | null;
  currency: string;
  /** Country code of the trust rules the account follows, e.g. "NG". */
  regime: string;
  isActive: boolean;
  clientLedgerCount: number | null;
  lastReconciledAt: string | null;
  lastReconciliationStatus: TrustReconciliationStatus | null;
  reconciliationDue: boolean | null;
  onlineCollectionStatus: string | null;
  /** Payments out above this need a second person; null or 0 means no limit. */
  approvalThreshold: number | null;
  closedAt: string | null;
  createdAt: string;
  availableActions?: TrustAccountAction[];
}

export interface TrustAccountPayload {
  accountName: string;
  accountNumber: string;
  accountType?: string;
  currency?: string;
  bankName?: string;
  approvalThreshold?: number;
}

export interface TrustSummary {
  trustAccountId: string;
  accountName: string;
  currency: string;
  balance: number;
  held: number;
  available: number;
  clientLedgerCount: number;
  overdrawnLedgerCount: number;
  /** Null for people who can't reconcile. */
  lastReconciledAt: string | null;
  lastReconciliationStatus: TrustReconciliationStatus | null;
  reconciliationDue: boolean | null;
  openFundingRequests: number;
  openFundingAmount: number;
  holdsAwaitingRelease: number;
  pendingApproval: number;
  paymentsAwaitingApproval: number;
}

export interface TrustRules {
  regime: string;
  accountTypes: string[];
  /** Fields each transaction type needs, e.g. DEPOSIT: ["paymentMethod", "counterparty", "reference"]. */
  requiredFields: Record<string, string[]>;
  /** Extra fields when the payment method is cash. */
  requiredFieldsForCash: Record<string, string[]>;
}

export interface TrustLedger {
  id: string;
  trustAccountId: string;
  caseId: string | null;
  caseNumber: string | null;
  caseTitle: string | null;
  clientName: string;
  currency: string;
  balance: number;
  heldAmount: number;
  pendingApprovalAmount: number | null;
  /** Balance less holds and money waiting for approval. */
  availableBalance: number;
  lastTransactionAt: string | null;
  openFundingRequests: number | null;
  closedAt: string | null;
  availableActions?: TrustLedgerAction[];
}

export type TrustLedgerSort = "clientName" | "balance" | "lastActivity";

export interface TrustLedgerParams extends Omit<SharedParams, "sort"> {
  trustAccountId?: string;
  caseId?: string;
  search?: string;
  hasBalance?: boolean;
  hasHolds?: boolean;
  sort?: TrustLedgerSort;
}

export interface TrustLedgerPayload {
  trustAccountId: string;
  caseId?: string;
  /** Optional when the case has a primary client. */
  clientName?: string;
}

export interface TrustTransaction {
  id: string;
  subledgerId: string;
  transactionType: TrustTransactionType;
  amount: number;
  currency: string;
  description: string | null;
  reference: string | null;
  balanceBefore: number;
  balanceAfter: number;
  transactionDate: string;
  paymentMethod: TrustPaymentMethod | null;
  counterparty: string | null;
  complianceFlags: string[] | null;
  reversalOf: string | null;
  reversed: boolean | null;
  reversedByTransactionId: string | null;
  invoiceId: string | null;
  invoiceNumber: string | null;
  transferPairId: string | null;
  caseId: string | null;
  caseNumber: string | null;
  clientName: string | null;
  createdBy: string | null;
  createdByName: string | null;
  createdAt: string;
  availableActions?: "REVERSE"[];
}

export interface TrustTransactionParams extends SharedParams {
  from?: string;
  to?: string;
  type?: TrustTransactionType[];
}

export interface TrustTransactionPayload {
  subledgerId: string;
  transactionType: "DEPOSIT" | "WITHDRAWAL";
  amount: number;
  description?: string;
  reference?: string;
  transactionDate?: string;
  paymentMethod?: TrustPaymentMethod;
  counterparty?: string;
}

export interface TrustFeeTransferPayload {
  subledgerId: string;
  invoiceId: string;
  amount: number;
  transactionDate?: string;
  reference?: string;
  description?: string;
}

export interface TrustTransferPayload {
  fromSubledgerId: string;
  toSubledgerId: string;
  amount: number;
  reason: string;
  reference?: string;
  transactionDate?: string;
}

/**
 * Money out above the account's approval limit waits for a second person (HTTP 202),
 * otherwise it's posted straight away (HTTP 201).
 */
export type TrustPaymentResult =
  | { kind: "posted"; transaction: TrustTransaction }
  | { kind: "awaiting-approval"; approval: TrustPaymentApproval };

export const TRUST_HOLD_STATUSES = [
  "ACTIVE",
  "RELEASE_REQUESTED",
  "RELEASED",
] as const;
export type TrustHoldStatus = (typeof TRUST_HOLD_STATUSES)[number];

export interface TrustHold {
  id: string;
  subledgerId: string;
  amount: number;
  currency: string;
  releaseCondition: string;
  status: TrustHoldStatus;
  fundingRequestId: string | null;
  caseId: string | null;
  caseNumber: string | null;
  clientName: string | null;
  placedByName: string | null;
  placedAt: string;
  releaseRequestedByName: string | null;
  releaseRequestedAt: string | null;
  releaseNote: string | null;
  releasedByName: string | null;
  releasedAt: string | null;
  rejectedByName: string | null;
  rejectedAt: string | null;
  availableActions?: ("REQUEST_RELEASE" | "APPROVE_RELEASE" | "REJECT_RELEASE")[];
}

export interface TrustHoldParams extends SharedParams {
  subledgerId?: string;
  caseId?: string;
  status?: TrustHoldStatus[];
}

export const TRUST_FUNDING_STATUSES = ["OPEN", "PAID", "CANCELLED"] as const;
export type TrustFundingStatus = (typeof TRUST_FUNDING_STATUSES)[number];

export interface TrustFundingRequest {
  id: string;
  subledgerId: string;
  caseId: string | null;
  caseNumber: string | null;
  caseTitle: string | null;
  clientName: string | null;
  amount: number;
  currency: string;
  purpose: string;
  holdCondition: string | null;
  status: TrustFundingStatus;
  requestedByName: string | null;
  requestedAt: string;
  paidAt: string | null;
  lastNoticeSentAt: string | null;
  cancelledByName: string | null;
  cancelledAt: string | null;
  availableActions?: ("CANCEL" | "RESEND_NOTICE")[];
}

export interface TrustFundingParams extends SharedParams {
  subledgerId?: string;
  caseId?: string;
  status?: TrustFundingStatus[];
}

export const TRUST_APPROVAL_STATUSES = [
  "PENDING_APPROVAL",
  "APPROVED",
  "REJECTED",
  "CANCELLED",
] as const;
export type TrustApprovalStatus = (typeof TRUST_APPROVAL_STATUSES)[number];

export interface TrustPaymentApproval {
  id: string;
  subledgerId: string;
  transactionType: TrustTransactionType;
  amount: number;
  currency: string;
  invoiceId: string | null;
  invoiceNumber: string | null;
  transactionDate: string | null;
  paymentMethod: TrustPaymentMethod | null;
  counterparty: string | null;
  reference: string | null;
  description: string | null;
  status: TrustApprovalStatus;
  requestedByName: string | null;
  requestedAt: string;
  decidedByName: string | null;
  decidedAt: string | null;
  decisionNote: string | null;
  caseId: string | null;
  caseNumber: string | null;
  clientName: string | null;
  availableActions?: ("APPROVE" | "REJECT" | "CANCEL")[];
}

export interface TrustApprovalParams extends SharedParams {
  subledgerId?: string;
  caseId?: string;
  status?: TrustApprovalStatus[];
}

export type TrustReconciliationStatus = "BALANCED" | "UNBALANCED";

export interface TrustReconciliationItem {
  type: string;
  description: string;
  amount: number;
  date: string | null;
  reference: string | null;
  subledgerId: string | null;
}

export interface TrustReconciliation {
  id: string;
  trustAccountId: string;
  statementDate: string;
  currency: string;
  bankBalance: number;
  bookBalance: number;
  ledgerTotal: number;
  inTransit: number;
  outstanding: number;
  expectedBankBalance: number;
  difference: number;
  status: TrustReconciliationStatus;
  items: TrustReconciliationItem[];
  notes: string | null;
  preparedByName: string | null;
  preparedAt: string;
  signedOffByName: string | null;
  signedOffAt: string | null;
  availableActions?: "SIGN_OFF"[];
}

export interface TrustReconcilePayload {
  statementDate: string;
  bankBalance: number;
  outstandingItems?: {
    description: string;
    amount: number;
    date?: string;
    reference?: string;
  }[];
  receivedOnlinePayments?: string[];
  notes?: string;
}

export interface TrustCollection {
  trustAccountId: string;
  status: string;
  serviceCode: string | null;
  requestedAt: string | null;
  activatedAt: string | null;
}

export interface TrustSettings {
  /** The firm's own choice; null means the default for its trust rules. */
  reconciliationIntervalDays: number | null;
  defaultReconciliationIntervalDays: number;
  effectiveReconciliationIntervalDays: number;
  updatedAt: string | null;
}

/** An online payment received into trust that the provider hadn't paid out to the bank yet. */
export interface TrustInTransit {
  transactionId: string;
  subledgerId: string;
  clientName: string | null;
  reference: string;
  amount: number;
  date: string;
  description: string | null;
}
