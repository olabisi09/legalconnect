export type ConflictStatus = "CLEARED" | "CONFLICTED" | "OVERRIDDEN";
export type ConflictSeverity = "DIRECT" | "POTENTIAL" | "INFO";

export interface ConflictParty {
  name: string;
  entityType?: "INDIVIDUAL" | "ORGANIZATION";
}

export interface ConflictCheckPayload {
  clientName?: string;
  clientEmail?: string;
  clientPhone?: string;
  opposingParties?: ConflictParty[];
  caseTitle?: string;
}

export interface ConflictMatch {
  id: string;
  /** Null when restricted (a case you're walled off from). */
  existingCaseId: string | null;
  caseNumber: string | null;
  caseTitle: string | null;
  caseStatus: string | null;
  matchedPartyName: string | null;
  matchedPartyRole: string | null;
  searchedName: string | null;
  searchedAs: "CLIENT" | "OPPOSING_PARTY" | "CASE_TITLE";
  severity: ConflictSeverity;
  restricted: boolean;
  matchScore: number;
  matchReason: string | null;
}

export interface ConflictCheck {
  id: string;
  caseTitle: string | null;
  clientName: string | null;
  clientEmail: string | null;
  clientPhone: string | null;
  opposingParties: ConflictParty[] | null;
  status: ConflictStatus;
  createdAt: string;
  createdBy: { id: string; name: string } | null;
  overrideReason: string | null;
  overriddenBy: { id: string; name: string } | null;
  overriddenAt: string | null;
  counts: { direct: number; potential: number; info: number } | null;
  /** Null in the history list; filled on GET /conflicts/{id}. */
  matches: ConflictMatch[] | null;
}
