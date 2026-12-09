export interface CaseDocument extends ClientDocumentFields {
  id: string;
  caseId: string;
  orgId: string;
  fileName: string;
  fileType: string;
  fileSize: number;
  status: string;
  confidentiality: string;
  description: string;
  uploadedBy: string;
  storageRef: string;
  checksum: string;
  createdAt: string;
  updatedAt: string;
}

export interface CaseDocumentVersion {
  id: string;
  documentId: string;
  versionNumber: number;
  storageRef: string;
  checksum: string;
  mimeType: string;
  contentLength: number;
  changeDescription: string;
  createdBy: string;
  createdAt: string;
}

export type DocumentDetail = CaseDocument & { versions: CaseDocumentVersion[] };

export type Confidentiality =
  | "OPEN"
  | "INTERNAL"
  | "CONFIDENTIAL"
  | "ATTORNEY_CLIENT_PRIVILEGED";

export type AccessLevel = "VIEW" | "COMMENT" | "EDIT" | "FULL_CONTROL";

/** CASE_CLIENTS: the portal clients of the document's case. */
export type ShareTargetType = "USER" | "TEAM" | "ROLE" | "ORGANIZATION" | "CASE_CLIENTS";

export type DocumentStatus =
  | "CREATED"
  | "UPLOADED"
  | "DRAFT"
  | "REVIEW"
  | "APPROVED"
  | "REJECTED"
  | "PUBLISHED"
  | "SUPERSEDED"
  | "ARCHIVED"
  | "DESTROYED";

export interface RegisterDocumentPayload {
  fileName: string;
  fileType?: string;
  fileSize?: number;
  confidentiality?: Confidentiality;
  description?: string;
}

export interface UploadFilePayload {
  id: string;
  file: File;
  changeDescription?: string;
}

export interface ShareDocumentPayload {
  id: string;
  targetType: ShareTargetType;
  /** Not needed for CASE_CLIENTS. */
  targetId?: string;
  accessLevel: AccessLevel;
  expiresAt?: string;
}

export interface TransitionPayload {
  id: string;
  newStatus: DocumentStatus;
  reason?: string;
}

export interface DocumentShare {
  id: string;
  documentId: string;
  targetType: ShareTargetType;
  targetId: string | null;
  targetRole?: string | null;
  accessLevel: AccessLevel;
  grantedBy: string;
  grantedAt: string;
  expiresAt: string | null;
  revoked: boolean;
  revokedAt: string | null;
}

export type ClientReviewStatus = "PENDING_REVIEW" | "ACCEPTED" | "REJECTED";

/** Fields on staff document responses about the case's portal clients. */
export interface ClientDocumentFields {
  /** FIRM, or CLIENT for a document a portal client uploaded. */
  source?: "FIRM" | "CLIENT";
  clientUploadedBy?: string | null;
  clientReviewStatus?: ClientReviewStatus | null;
  clientReviewReason?: string | null;
  clientReviewedAt?: string | null;
  /** Whether the case's portal clients can see it now. */
  sharedWithClient?: boolean;
}

export interface ClientReviewPayload {
  id: string;
  decision: "ACCEPTED" | "REJECTED";
  reason?: string;
}
