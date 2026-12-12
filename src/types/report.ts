export type ColumnKind = "TEXT" | "NUMBER" | "MONEY" | "HOURS" | "DATE" | "DATETIME" | "PERCENT";
export type FilterKind = "USER_LIST" | "CASE_LIST" | "LOOKUP" | "CHOICE" | "TEXT" | "NUMBER" | "BOOLEAN";
export type ReportFormat = "CSV" | "XLSX" | "PDF";
export type ReportVisibility = "PRIVATE" | "FIRM";

export interface ReportColumn {
  key: string;
  label: string;
  kind: ColumnKind;
  /** Adds up into the totals row. */
  total: boolean;
}

export interface ReportFilter {
  key: string;
  label: string;
  kind: FilterKind;
  /** LOOKUP: the list for GET /lookups?types=… */
  list: string | null;
  /** CHOICE: the allowed values. */
  choices: string[] | null;
}

/** GET /reports/types: only types the signed-in person can run. */
export interface ReportType {
  type: string;
  label: string;
  description: string;
  /** Describes "now": no date range. */
  snapshot: boolean;
  columns: ReportColumn[];
  filters: ReportFilter[];
  defaultConfig: Record<string, unknown>;
  /** THIS_MONTH, LAST_12_MONTHS…; null for snapshots. */
  defaultRange: string | null;
  /** The row column holding each row's currency, for MONEY columns. */
  currencyKey: string | null;
}

export type ReportConfig = Record<string, unknown> & { from?: string; to?: string };

export interface SavedReport {
  id: string;
  name: string;
  description: string | null;
  reportType: string;
  config: ReportConfig | null;
  createdAt: string;
  updatedAt: string | null;
  visibility: ReportVisibility;
  createdBy: { id: string; name: string } | null;
  /** Its creator or an admin: can edit, delete and schedule it. */
  canEdit: boolean;
}

export type ReportRow = Record<string, unknown>;

export interface ReportData {
  reportName: string | null;
  reportType: string;
  from: string | null;
  to: string | null;
  generatedAt: string;
  columns: ReportColumn[];
  columnKeys: string[];
  rows: ReportRow[];
  /** Sums over every row, not just this page; null when money is in several currencies. */
  totals: ReportRow | null;
  totalsByCurrency: ReportRow[] | null;
  currency: string | null;
  totalRows: number;
  page: number | null;
  size: number | null;
  /** More than maxRows matched; only the first maxRows are included. */
  truncated: boolean;
  maxRows: number;
}

export type Frequency = "DAILY" | "WEEKLY" | "MONTHLY";

export interface ReportSchedule {
  id: string;
  reportId: string;
  cronExpression: string | null;
  recipients: string[];
  format: ReportFormat;
  nextRunAt: string | null;
  lastRunAt: string | null;
  lastRunStatus: string | null;
  lastRunMessage: string | null;
  active: boolean;
  createdAt: string;
  /** Null for a cron schedule. */
  frequency: Frequency | null;
  dayOfWeek: string | null;
  dayOfMonth: number | null;
  /** HH:mm in timezone. */
  time: string | null;
  timezone: string | null;
  /** e.g. "Every Monday at 08:00, Lagos time". */
  description: string | null;
}

export interface SchedulePayload {
  recipients: string[];
  format: ReportFormat;
  frequency: Frequency;
  dayOfWeek?: string;
  dayOfMonth?: number;
  time: string;
  timezone?: string;
}

export interface ReportSettings {
  scheduledEmailEnabled: boolean;
  /** Empty: any domain. */
  allowedRecipientDomains: string[];
}
