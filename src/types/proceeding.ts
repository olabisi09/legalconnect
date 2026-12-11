export type ProceedingKind = "FIRST_INSTANCE" | "APPEAL" | "ARBITRATION" | "TRIBUNAL" | "OTHER";
export type ProceedingRole =
  | "CLAIMANT" | "DEFENDANT" | "APPELLANT" | "RESPONDENT"
  | "APPLICANT" | "PETITIONER" | "INTERESTED_PARTY" | "OTHER";
export type ProceedingStatus = "ACTIVE" | "STAYED" | "CONCLUDED";
export type ProceedingOutcome =
  | "JUDGMENT_FOR_CLIENT" | "JUDGMENT_AGAINST_CLIENT" | "SETTLED" | "STRUCK_OUT"
  | "DISMISSED" | "WITHDRAWN" | "DISCONTINUED" | "OTHER";

export interface Proceeding {
  id: string;
  caseId: string;
  kind: ProceedingKind;
  /** A code from the court list; send it back. */
  court: string | null;
  courtName: string | null;
  courtJurisdiction: string | null;
  division: string | null;
  /** e.g. "State High Court, Lagos, Ikeja Division". */
  displayName: string | null;
  suitNumber: string | null;
  judgeName: string | null;
  clientRole: ProceedingRole | null;
  status: ProceedingStatus;
  outcome: ProceedingOutcome | null;
  outcomeNotes: string | null;
  filedOn: string | null;
  concludedOn: string | null;
  appealFromId: string | null;
  /** The one the case is at now. */
  current: boolean;
  createdAt: string;
  updatedAt: string | null;
}

/** PUT replaces every field. Needs a court or a suit number. */
export interface ProceedingPayload {
  kind?: ProceedingKind;
  court?: string;
  /** Add a court that isn't in the list to the firm's list. */
  addCourt?: boolean;
  courtJurisdiction?: string;
  division?: string;
  suitNumber?: string;
  judgeName?: string;
  clientRole?: ProceedingRole;
  status?: ProceedingStatus;
  outcome?: ProceedingOutcome;
  outcomeNotes?: string;
  filedOn?: string;
  concludedOn?: string;
  appealFromId?: string;
}

/** Every field optional: an empty body records an appeal with sensible defaults. */
export interface AppealPayload {
  court?: string;
  addCourt?: boolean;
  courtJurisdiction?: string;
  division?: string;
  suitNumber?: string;
  judgeName?: string;
  clientRole?: ProceedingRole;
  filedOn?: string;
  priorOutcome?: ProceedingOutcome;
  priorOutcomeNotes?: string;
  priorConcludedOn?: string;
}

export interface LookupItem {
  code: string;
  label: string;
}
