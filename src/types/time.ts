import type { SharedParams } from "./shared";

// Backend: com.legalconnect.common.enums.TimeEntryStatus / ExpenseStatus.
// Sent-back items are DRAFT with rejectedAt set.
export const WORK_STATUSES = ["DRAFT", "SUBMITTED", "APPROVED", "BILLED"] as const;
export type WorkStatus = (typeof WORK_STATUSES)[number];

/** Worked out by the backend for the current user; a listed action won't be refused. */
export type WorkAction = "EDIT" | "DELETE" | "SUBMIT" | "APPROVE" | "REJECT";

/** Where a time entry's rate comes from; NONE means it's unpriced and will block billing. */
export type RateSource =
  | "ENTRY"
  | "CASE_POLICY"
  | "USER_DEFAULT"
  | "FIRM_DEFAULT"
  | "NONE";

export interface TimeEntry {
  id: string;
  caseId: string;
  caseNumber: string | null;
  caseTitle: string | null;
  userId: string;
  userName: string | null;
  entryDate: string;
  durationMinutes: number;
  description: string;
  isBillable: boolean;
  /** The rate set on the entry itself, if any. */
  hourlyRate: number | null;
  amount: number | null;
  /** The rate billing will use, and where it comes from. */
  effectiveRate: number | null;
  effectiveAmount: number | null;
  rateSource: RateSource;
  currency: string | null;
  status: WorkStatus;
  approvedByName: string | null;
  approvedAt: string | null;
  rejectionReason: string | null;
  rejectedBy: string | null;
  rejectedByName: string | null;
  rejectedAt: string | null;
  invoiceId: string | null;
  invoiceNumber: string | null;
  createdAt: string;
  availableActions?: WorkAction[];
}

export interface TimeEntryPayload {
  entryDate: string;
  durationMinutes: number;
  description: string;
  isBillable?: boolean;
  hourlyRate?: number;
}

// Backend: com.legalconnect.common.enums.ExpenseCategory
export const EXPENSE_CATEGORIES = [
  "FILING_FEES",
  "SERVICE_FEES",
  "TRAVEL",
  "MEALS",
  "EXPERT_WITNESS",
  "COPYING",
  "POSTAGE",
  "RESEARCH",
  "MISC",
] as const;
export type ExpenseCategory = (typeof EXPENSE_CATEGORIES)[number];

export const EXPENSE_CATEGORY_LABELS: Record<ExpenseCategory, string> = {
  FILING_FEES: "Filing fees",
  SERVICE_FEES: "Service fees",
  TRAVEL: "Travel",
  MEALS: "Meals",
  EXPERT_WITNESS: "Expert witness",
  COPYING: "Copying",
  POSTAGE: "Postage",
  RESEARCH: "Research",
  MISC: "Other",
};

export interface Expense {
  id: string;
  caseId: string;
  caseNumber: string | null;
  caseTitle: string | null;
  userId: string;
  userName: string | null;
  entryDate: string | null;
  category: ExpenseCategory | null;
  amount: number;
  currency: string | null;
  description: string | null;
  billable: boolean | null;
  /** A receipt file attached to the expense (download through documents). */
  receiptDocumentId: string | null;
  status: WorkStatus;
  approvedByName: string | null;
  approvedAt: string | null;
  rejectionReason: string | null;
  rejectedBy: string | null;
  rejectedByName: string | null;
  rejectedAt: string | null;
  invoiceId: string | null;
  invoiceNumber: string | null;
  createdAt: string;
  availableActions?: WorkAction[];
}

export interface ExpensePayload {
  entryDate?: string;
  category?: ExpenseCategory;
  amount: number;
  description?: string;
  billable?: boolean;
}

export type WorkSort = "entryDate" | "amount";

/** Filters shared by the "mine", "awaiting approval" and per-case lists. */
export interface WorkParams extends Omit<SharedParams, "sort"> {
  status?: WorkStatus[];
  caseId?: string;
  userId?: string;
  from?: string;
  to?: string;
  billable?: boolean;
  sort?: WorkSort | "userName";
  /** Time only; ["NONE"] lists unpriced time. */
  rateSource?: RateSource[];
}

export interface TimeSummary {
  from: string;
  to: string;
  entries: number;
  hoursLogged: number;
  billableHours: number;
  billableAmount: number;
  currency: string | null;
  unpricedBillableEntries: number;
  drafts: number;
  sentBack: number;
  awaitingApproval: number;
}

/** One person's time in a period, for the team view. */
export interface TimeByUser {
  userId: string;
  userName: string | null;
  entries: number;
  hoursLogged: number;
  billableHours: number;
  billableAmount: number;
  unpricedBillableEntries: number;
  drafts: number;
  sentBack: number;
  awaitingApproval: number;
}
