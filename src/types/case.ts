import { CASE_STATUSES } from "@/lib/enums";
import { SharedParams } from "./shared";

export interface Case {
  id: string;
  caseNumber: string;
  title: string;
  description: string;
  caseType: string;
  stage: string;
  status: string;
  priority: string;
  practiceArea: string;
  jurisdictionCode: string;
  workflowDefinitionId: string;
  workflowInstanceId: string;
  legalHold: boolean;
  openedAt: string;
  closedAt: string;
  partyCount: number;
  teamCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface CaseDetail {
  id: string;
  caseNumber: string;
  title: string;
  description: string;
  caseType: string;
  stage: string;
  status: string;
  priority: string;
  practiceArea: string;
  jurisdictionCode: string;
  openedAt: string;
  closedAt: string;
  resolvedAt: string;
  engagementId: string;
  workflowDefinitionId: string;
  workflowInstanceId: string;
  legalHold: boolean;
  legalHoldReason: string;
  legalHoldAt: string;
  partyCount: number;
  teamCount: number;
  parties: Party[];
  team: Team[];
  notes: Note[];
  deadlines: Deadline[];
  milestones: Milestone[];
  transitions: Transition[];
  /** What the caller can do to the case now, worked out by the backend. */
  availableActions?: CaseAction[];
  proceedings?: import("./proceeding").Proceeding[];
  /** The proceeding the case is at now. */
  currentProceeding?: import("./proceeding").Proceeding | null;
  conflictCheckId?: string | null;
  /** Stages the case can move to next (POST /cases/{id}/transitions). */
  nextStages?: NextStage[];
  createdAt: string;
  updatedAt: string;
}

export type CaseAction =
  | "EDIT"
  | "ADD_NOTE"
  | "CHANGE_STAGE"
  | "CLOSE"
  | "REOPEN"
  | "OVERRIDE_STAGE"
  | "ASSIGN"
  | "PLACE_LEGAL_HOLD"
  | "LIFT_LEGAL_HOLD"
  | "DELETE";

export interface NextStage {
  stage: CaseStage;
  requiresReason: boolean;
}

export const CASE_STAGES = [
  "INTAKE",
  "PLEADING",
  "DISCOVERY",
  "MOTIONS",
  "PRE_TRIAL",
  "TRIAL",
  "POST_TRIAL",
  "DILIGENCE",
  "DRAFTING",
  "NEGOTIATION",
  "EXECUTION",
  "POST_CLOSING",
  "RESEARCH",
  "REVIEW",
  "DELIVERY",
  "INVESTIGATION",
  "ANALYSIS",
  "REPORTING",
  "REMEDIATION",
  "MONITORING",
  "INITIATION",
  "PANEL_SELECTION",
  "PRELIMINARY",
  "HEARING",
  "AWARD",
  "ACTION",
  "RECORD",
  "RESOLVED",
  "CLOSED",
  "REOPENED",
] as const;

export type CaseStage = (typeof CASE_STAGES)[number];

export interface Transition {
  id: string;
  fromStage: string;
  toStage: string;
  fromStatus: string;
  toStatus: string;
  reason: string;
  actorId: string;
  timestamp: string;
  override: boolean;
}

export interface Milestone {
  id: string;
  title: string;
  description: string;
  targetDate: string;
  reachedAt: string;
}

export interface Deadline {
  id: string;
  title: string;
  description: string;
  dueDate: string;
  completed: boolean;
  completedAt: string;
}

export interface Note {
  id: string;
  content: string;
  authorId: string;
  createdAt: string;
  updatedAt: string;
  private: boolean;
}

export interface Team {
  id: string;
  userId: string;
  teamRole: string;
  accessLevel: string;
  ethicalWall: boolean;
}

export interface Party {
  id: string;
  partyType: string;
  firstName: string;
  lastName: string;
  entityName: string;
  entityType: string;
  email: string;
  phone: string;
  primaryClient: boolean;
}

export const TEAM_ROLES = [
  "LEAD_COUNSEL",
  "LEAD_ATTORNEY",
  "ASSOCIATE",
  "PARALEGAL",
  "LEGAL_ASSISTANT",
  "OF_COUNSEL",
  "CONTRACT_LAWYER",
  "SUPERVISING",
] as const;
export type TeamRole = (typeof TEAM_ROLES)[number];

/** Case access levels; FULL and READ_WRITE can change the case (hearings, deadlines, edits). */
export const CASE_ACCESS_LEVELS = [
  "FULL",
  "READ_WRITE",
  "LIMITED",
  "READ_ONLY",
] as const;
export type CaseAccessLevel = (typeof CASE_ACCESS_LEVELS)[number];

export interface AddTeamMemberPayload {
  caseId: string;
  userId: string;
  teamRole: TeamRole;
  accessLevel: CaseAccessLevel;
}

export interface CasePayload {
  title: string;
  description?: string;
  practiceArea: string;
  jurisdictionCode?: string;
  priority: string;
  parties: Partial<Omit<Party, "id">>[];
  /** A CLEARED or OVERRIDDEN conflict check (409 CONFLICT_CHECK_NOT_CLEARED otherwise). */
  conflictCheckId?: string;
}

export type CaseStatus = (typeof CASE_STATUSES)[number];

export type CaseType =
  | "LITIGATION"
  | "TRANSACTION"
  | "CORPORATE"
  | "FAMILY"
  | "PROBATE"
  | "INTERNAL";

export type CaseParams = Partial<
  Pick<
    Case,
    | "status"
    | "practiceArea"
    | "priority"
    | "stage"
    | "caseType"
    | "jurisdictionCode"
    | "legalHold"
  >
> & { search?: string } & SharedParams;

export interface CaseLink {
  id: string;
  orgId: string;
  sourceCaseId: string;
  targetCaseId: string;
  linkType: string;
  status: string;
  notes: string;
  removedAt: string;
  removedReason: string;
  createdAt: string;
  updatedAt: string;
}

export interface CaseLinkPayload {
  sourceCaseId: string;
  targetCaseId: string;
  linkType: string;
  notes?: string;
}

// RELATED, CONSOLIDATED, DEPENDENT, APPEAL, CROSS_REFERENCE, PRECEDENT, PARENT, DUPLICATE
export type CaseLinkType =
  | "RELATED"
  | "CONSOLIDATED"
  | "DEPENDENT"
  | "APPEAL"
  | "CROSS_REFERENCE"
  | "PRECEDENT"
  | "PARENT"
  | "DUPLICATE";

export type CaseLinkParams = { caseId?: string; page?: number; size?: number };
