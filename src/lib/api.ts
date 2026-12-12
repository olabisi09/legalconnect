import {
  AdvancedPageResponse,
  ApiResponse,
  PagedResponse,
} from "@/types/shared";
import type { AuditLogParams } from "@/types/admin";
import { apiClient, unwrap } from "./api-client";
import {
  AuthResponse,
  OrgRole,
  RegisterPayload,
  RegisterResponse,
} from "@/types/auth";
import { AuditLog } from "@/types/admin";
import type {
  ApiKey,
  ApiKeyWithSecret,
  BackupCodes,
  LawyerProfile,
  LawyerProfilePayload,
  MfaEnrollment,
  MfaStatus,
  MfaVerifyResult,
  MyProfile,
  PlatformRole,
  PlatformSettings,
  PlatformStaff,
  ProfilePayload,
  RoleInfo,
  Session,
  Subscription,
} from "@/types/settings";
import type { UserInfo } from "@/types/auth";
import type {
  BusinessInfoPayload,
  KycDocumentType,
  KycDocumentTypeInfo,
  Merchant,
  SettlementChange,
  SettlementPayload,
  TrustCollectionRequest,
} from "@/types/merchant";
import {
  Case,
  CaseDetail,
  CaseLink,
  CaseLinkParams,
  CaseLinkPayload,
  CaseParams,
  CasePayload,
  CaseStage,
  AddTeamMemberPayload,
} from "@/types/case";
import {
  FirmProfilePayload,
  FirmSecuritySettings,
  Organization,
  OrganizationDetail,
  OrganizationParams,
  PasswordPolicy,
} from "@/types/organization";
import {
  Notification,
  NotificationPreferences,
  NotificationPreferencesPatch,
  NotificationTypeInfo,
} from "@/types/notification";
import { Event, EventPayload } from "@/types/event";
import type {
  ClientListParams,
  ClientRole,
  InviteClientPayload,
  PortalClient,
} from "@/types/client";
import type {
  AppealPayload,
  LookupItem,
  Proceeding,
  ProceedingPayload,
} from "@/types/proceeding";
import type {
  ReportConfig,
  ReportData,
  ReportFormat,
  ReportSchedule,
  ReportSettings,
  ReportType,
  ReportVisibility,
  SavedReport,
  SchedulePayload,
} from "@/types/report";
import type { ConflictCheck, ConflictCheckPayload, ConflictStatus } from "@/types/conflict";
import type {
  CreateTaskPayload,
  Task,
  TaskStatus,
  TaskView,
  UpdateTaskPayload,
} from "@/types/task";
import type {
  CaseMessage,
  ConversationDetail,
  InboxItem,
  InboxKind,
  InboxUnread,
  MessageCursor,
  MessagePage,
  MessageVisibility,
  SendCaseMessagePayload,
} from "@/types/message";
import {
  AcceptInvitationPayload,
  InvitePayload,
  TeamMember,
  TeamMemberParams,
  UserStatus,
} from "@/types/user";
import {
  CaseDocument,
  DocumentDetail,
  DocumentStatus,
  RegisterDocumentPayload,
  ShareDocumentPayload,
  DocumentShare,
  ClientReviewPayload,
  TransitionPayload,
  UploadFilePayload,
} from "@/types/document";
import {
  downloadDocumentFile,
  getFileNameFromContentDispositionHeader,
} from "./download";
import { useAuthStore } from "@/store/auth-store";
import {
  Hearing,
  HearingClientSettingsPayload,
  HearingParams,
  HearingPayload,
} from "@/types/hearing";
import { DashboardResponse } from "@/types/dashboard";
import {
  Expense,
  ExpensePayload,
  TimeEntry,
  TimeEntryPayload,
  TimeByUser,
  TimeSummary,
  WorkParams,
} from "@/types/time";
import {
  TrustAccount,
  TrustAccountPayload,
  TrustApprovalParams,
  TrustCollection,
  TrustFeeTransferPayload,
  TrustFundingParams,
  TrustFundingRequest,
  TrustHold,
  TrustInTransit,
  TrustHoldParams,
  TrustLedger,
  TrustLedgerParams,
  TrustLedgerPayload,
  TrustPaymentApproval,
  TrustPaymentResult,
  TrustReconcilePayload,
  TrustReconciliation,
  TrustRules,
  TrustSettings,
  TrustSummary,
  TrustTransaction,
  TrustTransactionParams,
  TrustTransactionPayload,
  TrustTransferPayload,
} from "@/types/trust";
import {
  BillingProfile,
  BillingProfilePayload,
  CaseBillingPolicy,
  CaseBillingPolicyPayload,
  CreditNote,
  CreditNoteParams,
  CreditNotePayload,
  GenerateInvoicePayload,
  Invoice,
  InvoiceHistoryEntry,
  InvoiceLinePayload,
  InvoiceParams,
  InvoiceSummary,
  PaymentAllocation,
  RecordPaymentPayload,
  UnbilledWork,
  UpdateInvoicePayload,
  UserRate,
  WriteOff,
  WriteOffParams,
  WriteOffPayload,
} from "@/types/billing";

// Reads the current user's role at call time (not at module load), since
// useAuthStore.getState() is only a snapshot of the store at the moment
// it's called - it doesn't update reactively like the `useAuthStore()` hook.
const isClientRole = () => useAuthStore.getState().user?.role === "CLIENT";

export const authAPI = {
  login: async (payload: {
    email: string;
    password: string;
    mfaCode?: string;
  }) =>
    await apiClient
      .post<ApiResponse<AuthResponse>>("/auth/login", payload)
      .then(unwrap),

  register: async (payload: RegisterPayload) =>
    await apiClient
      .post<ApiResponse<RegisterResponse>>("/onboarding/setup", payload)
      .then(unwrap),

  forgotPassword: async (payload: { email: string }) =>
    await apiClient
      .post<
        ApiResponse<{ message: string; expiresIn: number }>
      >("/auth/password/reset-request", payload)
      .then(unwrap),

  resetPassword: async (payload: { password: string; token: string }) =>
    await apiClient.post("/auth/password/reset", payload).then(unwrap),

  logout: async (payload?: { refreshToken?: string }) =>
    await apiClient.post("/auth/logout", payload).then(unwrap),

  enableMFA: async () =>
    await apiClient
      .post<
        ApiResponse<{ secret: string; qrCodeUrl: string; verified: boolean }>
      >("/auth/mfa/enroll", { type: "totp" })
      .then(unwrap),

  /** backupCodes is filled only when the firm allows them, and only this once. */
  verifyMFA: async (payload: { code: string }) =>
    await apiClient
      .post<ApiResponse<MfaVerifyResult>>("/auth/mfa/verify", payload)
      .then(unwrap),
};

export const auditAPI = {
  getAuditLogs: async (params?: AuditLogParams) =>
    await apiClient
      .get<ApiResponse<PagedResponse<AuditLog>>>("/audit-logs", { params })
      .then(unwrap),
  exportAuditLogs: async (params?: AuditLogParams) =>
    await apiClient
      .get<ApiResponse<string>>("/audit-logs/export", { params })
      .then(unwrap),
};

export const caseAPI = {
  getCases: async (params?: CaseParams) =>
    await apiClient
      .get<ApiResponse<PagedResponse<Case>>>("/cases", { params })
      .then(unwrap),

  /** The backend names the flag isPrimaryClient; the app reads primaryClient. */
  getCaseDetails: async (caseId: string) =>
    await apiClient
      .get<ApiResponse<CaseDetail>>(`/cases/${caseId}`)
      .then(unwrap)
      .then((c) =>
        c
          ? {
              ...c,
              parties: (c.parties ?? []).map((p) => ({
                ...p,
                primaryClient:
                  p.primaryClient ?? (p as { isPrimaryClient?: boolean }).isPrimaryClient ?? false,
              })),
            }
          : c,
      ),

  createCase: async (payload: CasePayload) =>
    await apiClient.post<ApiResponse<Case>>("/cases", payload).then(unwrap),

  updateCase: async (caseId: string, payload: Partial<CasePayload>) =>
    await apiClient
      .put<ApiResponse<Case>>(`/cases/${caseId}`, payload)
      .then(unwrap),

  deleteCase: async (caseId: string) =>
    await apiClient
      .delete<ApiResponse<{ message: string }>>(`/cases/${caseId}`)
      .then(unwrap),

  /** A move the case type allows (one of nextStages). */
  transitionCase: async ({
    caseId,
    ...rest
  }: {
    caseId: string;
    newStage: CaseStage;
    reason?: string;
  }) =>
    await apiClient
      .post<ApiResponse<CaseDetail>>(`/cases/${caseId}/transitions`, rest)
      .then(unwrap),

  /** Any stage, recorded as an override; needs a reason. */
  overrideStage: async ({
    caseId,
    ...rest
  }: {
    caseId: string;
    newStage: CaseStage;
    reason: string;
  }) =>
    await apiClient
      .post<ApiResponse<CaseDetail>>(`/cases/${caseId}/override-stage`, rest)
      .then(unwrap),

  addNote: async ({
    caseId,
    ...rest
  }: {
    caseId: string;
    content: string;
    isPrivate: boolean;
  }) =>
    await apiClient
      .post<ApiResponse<unknown>>(`/cases/${caseId}/notes`, rest)
      .then(unwrap),

  applyLegalHold: async ({
    caseId,
    ...rest
  }: {
    caseId: string;
    reason: string;
    holdInstruction: string;
  }) =>
    await apiClient
      .put<ApiResponse<Case>>(`/cases/${caseId}/legal-hold`, rest)
      .then(unwrap),

  removeLegalHold: async (caseId: string) =>
    await apiClient
      .delete<ApiResponse<Case>>(`/cases/${caseId}/legal-hold`)
      .then(unwrap),

  createDeadline: async ({
    caseId,
    ...rest
  }: {
    caseId: string;
    title: string;
    description?: string;
    dueDate: string;
  }) =>
    await apiClient
      .post<
        ApiResponse<{ message: string }>
      >(`/cases/${caseId}/deadlines`, rest)
      .then(unwrap),
  /** Firm admins can do these on any case in the firm; others need to be on its team. */
  addTeamMember: async ({ caseId, ...rest }: AddTeamMemberPayload) =>
    await apiClient
      .post<ApiResponse<CaseDetail>>(`/cases/${caseId}/team`, rest)
      .then(unwrap),
  removeTeamMember: async ({ caseId, userId }: { caseId: string; userId: string }) =>
    await apiClient
      .delete<ApiResponse<CaseDetail>>(`/cases/${caseId}/team/${userId}`)
      .then(unwrap),
  assignStandingTeam: async ({ caseId, teamId }: { caseId: string; teamId: string }) =>
    await apiClient
      .post<ApiResponse<CaseDetail>>(`/cases/${caseId}/team/assign-team/${teamId}`)
      .then(unwrap),
  getCaseLinks: async (params?: CaseLinkParams) =>
    await apiClient
      .get<ApiResponse<PagedResponse<CaseLink>>>("/case-links", { params })
      .then(unwrap),
  createCaseLink: async (payload: CaseLinkPayload) =>
    await apiClient
      .post<ApiResponse<CaseLink>>("/case-links", payload)
      .then(unwrap),
  removeCaseLink: async ({
    linkId,
    ...payload
  }: {
    linkId: string;
    reason: string;
  }) =>
    await apiClient
      .post<ApiResponse<any>>(`/case-links/${linkId}/remove`, payload)
      .then(unwrap),
};

export const documentAPI = {
  getDocuments: async (caseId: string) =>
    await apiClient
      .get<
        ApiResponse<AdvancedPageResponse<CaseDocument>>
      >(`/cases/${caseId}/documents`)
      .then(unwrap),

  getDocumentDetails: async (docId: string) =>
    await apiClient
      .get<ApiResponse<DocumentDetail>>(`/documents/${docId}/detail`)
      .then(unwrap),
  downloadDocument: async (documentId: string) =>
    await apiClient
      .get<Blob>(`/documents/${documentId}/download`, {
        responseType: "blob",
      })
      .then(async (res) => {
        const contentDispositionHeader = res.headers["content-disposition"];
        const fileName = getFileNameFromContentDispositionHeader(
          contentDispositionHeader,
        );
        await downloadDocumentFile(res.data, fileName);
      }),
  registerDocument: async ({
    caseId,
    ...rest
  }: { caseId: string } & RegisterDocumentPayload) =>
    await apiClient
      .post<ApiResponse<CaseDocument>>(`/cases/${caseId}/documents`, rest)
      .then(unwrap),
  uploadDocument: async ({ id, ...rest }: UploadFilePayload) =>
    await apiClient
      .post<ApiResponse<CaseDocument>>(`/documents/${id}/upload-file`, rest, {
        headers: {
          "Content-Type": "multipart/form-data",
        },
      })
      .then(unwrap),
  createTransition: async ({
    docId,
    ...rest
  }: {
    docId: string;
    newStatus: DocumentStatus;
    reason?: string;
  }) =>
    await apiClient
      .post<ApiResponse<any>>(`/documents/${docId}/transitions`, rest)
      .then(unwrap),
  checkInDocument: async (docId: string) =>
    await apiClient
      .post<ApiResponse<any>>(`/documents/${docId}/check-in`)
      .then(unwrap),
  checkOutDocument: async (docId: string) =>
    await apiClient
      .post<ApiResponse<any>>(`/documents/${docId}/check-out`)
      .then(unwrap),
  share: async ({ id, ...payload }: ShareDocumentPayload) =>
    await apiClient
      .post<ApiResponse<any>>(`/documents/${id}/shares`, payload)
      .then(unwrap),
  shares: async (docId: string) =>
    await apiClient
      .get<ApiResponse<DocumentShare[]>>(`/documents/${docId}/shares`)
      .then(unwrap),
  /** A client's upload: accept it, or turn it down with a reason the client sees. */
  clientReview: async ({ id, ...payload }: ClientReviewPayload) =>
    await apiClient
      .post<ApiResponse<CaseDocument>>(`/documents/${id}/client-review`, payload)
      .then(unwrap),
  revokeShare: async ({ id, shareId }: { id: string; shareId: string }) =>
    await apiClient
      .delete<ApiResponse<unknown>>(`/documents/${id}/shares/${shareId}`)
      .then(unwrap),
  transition: async ({ id, ...payload }: TransitionPayload) =>
    await apiClient
      .post<ApiResponse<any>>(`/documents/${id}/transitions`, payload)
      .then(unwrap),
  delete: async (docId: string) =>
    await apiClient
      .delete<ApiResponse<any>>(`/documents/${docId}`)
      .then(unwrap),
  addEthicalWall: async ({
    id,
    ...payload
  }: {
    id: string;
    userId: string;
    reason: string;
  }) =>
    await apiClient
      .post<ApiResponse<any>>(`/documents/${id}/ethical-wall`, payload)
      .then(unwrap),
  removeEthicalWall: async ({
    id,
    restrictionId,
  }: {
    id: string;
    restrictionId: string;
  }) =>
    await apiClient
      .delete<
        ApiResponse<any>
      >(`/documents/${id}/ethical-wall/${restrictionId}`)
      .then(unwrap),
};

export const orgAPI = {
  getOrgs: async (params?: OrganizationParams) =>
    await apiClient
      .get<ApiResponse<PagedResponse<Organization>>>("/organizations", {
        params,
      })
      .then(unwrap),
  getOrgDetails: async (orgId: string) =>
    await apiClient
      .get<ApiResponse<OrganizationDetail>>(`/organizations/${orgId}`)
      .then(unwrap),
  /** Needs ORGANIZATION:USER_INVITE. Empty strings clear optional fields. */
  updateFirm: async ({ orgId, ...payload }: FirmProfilePayload & { orgId: string }) =>
    await apiClient
      .put<ApiResponse<OrganizationDetail>>(`/organizations/${orgId}`, payload)
      .then(unwrap),
  /** PNG or JPEG up to 2 MB. Shown on invoices, client emails and the portal. */
  uploadLogo: async ({ orgId, file }: { orgId: string; file: File }) => {
    const form = new FormData();
    form.append("file", file);
    return await apiClient
      .post<ApiResponse<OrganizationDetail>>(`/organizations/${orgId}/logo`, form)
      .then(unwrap);
  },
  removeLogo: async (orgId: string) =>
    await apiClient
      .delete<ApiResponse<OrganizationDetail>>(`/organizations/${orgId}/logo`)
      .then(unwrap),
  securitySettings: async (orgId: string) =>
    await apiClient
      .get<ApiResponse<FirmSecuritySettings>>(`/organizations/${orgId}/settings`)
      .then(unwrap),
  /** Any subset of the settings. */
  updateSecuritySettings: async ({
    orgId,
    ...patch
  }: Partial<FirmSecuritySettings> & { orgId: string }) =>
    await apiClient
      .patch<ApiResponse<FirmSecuritySettings>>(`/organizations/${orgId}/settings`, patch)
      .then(unwrap),
  passwordPolicy: async () =>
    await apiClient.get<ApiResponse<PasswordPolicy>>("/admin/password-policy").then(unwrap),
  updatePasswordPolicy: async (policy: PasswordPolicy) =>
    await apiClient
      .put<ApiResponse<PasswordPolicy>>("/admin/password-policy", policy)
      .then(unwrap),
};

/** Everyone in the caller's firm, for any firm user (GET /users). */
export interface DirectoryUser {
  id: string;
  email: string;
  firstName: string | null;
  lastName: string | null;
  role: string | null;
}

export const directoryAPI = {
  search: async (params?: { query?: string; page?: number; size?: number }) =>
    await apiClient
      .get<ApiResponse<PagedResponse<DirectoryUser>>>("/users", { params })
      .then(unwrap),
};

/** Standing teams (TEAM:READ), to copy onto a case team. */
export const standingTeamAPI = {
  list: async () =>
    await apiClient
      .get<ApiResponse<PagedResponse<{ id: string; name: string; memberCount?: number }>>>(
        "/teams",
        { params: { page: 0, size: 100 } },
      )
      .then(unwrap),
};

export const lookupAPI = {
  /** Choice lists: send the code, show the label. */
  get: async (types: string[]) =>
    await apiClient
      .get<ApiResponse<Record<string, LookupItem[]>>>("/lookups", {
        params: { types: types.join(",") },
      })
      .then(unwrap),
};

/** Portal clients: firm-wide management is admin-only; case routes need write access on the case. */
export const portalClientAPI = {
  /** Lawyers can read this list too. */
  list: async ({ orgId, ...params }: ClientListParams & { orgId: string }) =>
    await apiClient
      .get<ApiResponse<PagedResponse<PortalClient>>>(`/organizations/${orgId}/clients`, {
        params,
      })
      .then(unwrap),
  get: async ({ orgId, id }: { orgId: string; id: string }) =>
    await apiClient
      .get<ApiResponse<PortalClient>>(`/organizations/${orgId}/clients/${id}`)
      .then(unwrap),
  inviteToCase: async ({ caseId, ...payload }: InviteClientPayload & { caseId: string }) =>
    await apiClient
      .post<ApiResponse<PortalClient>>(`/cases/${caseId}/clients/invite`, payload)
      .then(unwrap),
  addToCase: async ({ caseId, clientUserId }: { caseId: string; clientUserId: string }) =>
    await apiClient
      .post<ApiResponse<unknown>>(`/cases/${caseId}/clients/${clientUserId}`)
      .then(unwrap),
  removeFromCase: async ({ caseId, clientUserId }: { caseId: string; clientUserId: string }) =>
    await apiClient
      .delete<ApiResponse<unknown>>(`/cases/${caseId}/clients/${clientUserId}`)
      .then(unwrap),
  // Admin only from here.
  setRole: async ({ id, role }: { id: string; role: ClientRole }) =>
    await apiClient
      .put<ApiResponse<PortalClient>>(`/admin/client/${id}/role`, { role })
      .then(unwrap),
  setStatus: async ({ id, status }: { id: string; status: "ACTIVE" | "SUSPENDED" }) =>
    await apiClient
      .put<ApiResponse<PortalClient>>(`/admin/client/${id}/status`, { status })
      .then(unwrap),
  resend: async (id: string) =>
    await apiClient
      .post<ApiResponse<{ emailSent: boolean; invitationExpiresAt: string }>>(
        `/admin/client/${id}/resend-invitation`,
      )
      .then(unwrap),
  /** Deactivates and signs them out; their messages and uploads stay. */
  deactivate: async (id: string) => {
    await apiClient.delete(`/admin/client/${id}`);
  },
};

export const proceedingAPI = {
  list: async (caseId: string) =>
    await apiClient
      .get<ApiResponse<Proceeding[]>>(`/cases/${caseId}/proceedings`)
      .then(unwrap),
  add: async ({ caseId, ...payload }: ProceedingPayload & { caseId: string }) =>
    await apiClient
      .post<ApiResponse<Proceeding>>(`/cases/${caseId}/proceedings`, payload)
      .then(unwrap),
  update: async ({ caseId, id, ...payload }: ProceedingPayload & { caseId: string; id: string }) =>
    await apiClient
      .put<ApiResponse<Proceeding>>(`/cases/${caseId}/proceedings/${id}`, payload)
      .then(unwrap),
  appeal: async ({ caseId, id, ...payload }: AppealPayload & { caseId: string; id: string }) =>
    await apiClient
      .post<ApiResponse<Proceeding[]>>(`/cases/${caseId}/proceedings/${id}/appeal`, payload)
      .then(unwrap),
  remove: async ({ caseId, id }: { caseId: string; id: string }) => {
    await apiClient.delete(`/cases/${caseId}/proceedings/${id}`);
  },
};

export const conflictAPI = {
  run: async (payload: ConflictCheckPayload) =>
    await apiClient.post<ApiResponse<ConflictCheck>>("/conflicts/check", payload).then(unwrap),
  /** Newest first; matches is null here. */
  list: async (params: { search?: string; status?: ConflictStatus; page?: number; size?: number }) =>
    await apiClient
      .get<ApiResponse<PagedResponse<ConflictCheck>>>("/conflicts", { params })
      .then(unwrap),
  get: async (id: string) =>
    await apiClient.get<ApiResponse<ConflictCheck>>(`/conflicts/${id}`).then(unwrap),
  /** CONFLICT:OVERRIDE (admins); reason required. */
  override: async ({ id, reason }: { id: string; reason: string }) =>
    await apiClient
      .post<ApiResponse<ConflictCheck>>(`/conflicts/${id}/override`, { reason })
      .then(unwrap),
};

export const reportAPI = {
  types: async () => await apiClient.get<ApiResponse<ReportType[]>>("/reports/types").then(unwrap),
  list: async () => await apiClient.get<ApiResponse<SavedReport[]>>("/reports").then(unwrap),
  get: async (id: string) =>
    await apiClient.get<ApiResponse<SavedReport>>(`/reports/${id}`).then(unwrap),
  data: async ({ id, ...params }: { id: string; from?: string; to?: string; page?: number; size?: number }) =>
    await apiClient
      .get<ApiResponse<ReportData>>(`/reports/${id}/data`, { params })
      .then(unwrap),
  /** Run a report without saving it. */
  preview: async (payload: {
    reportType: string;
    config: ReportConfig;
    from?: string;
    to?: string;
    page?: number;
    size?: number;
  }) => await apiClient.post<ApiResponse<ReportData>>("/reports/preview", payload).then(unwrap),
  create: async (payload: {
    name: string;
    description?: string;
    reportType: string;
    config: ReportConfig;
    visibility: ReportVisibility;
  }) => await apiClient.post<ApiResponse<SavedReport>>("/reports", payload).then(unwrap),
  update: async ({
    id,
    ...payload
  }: {
    id: string;
    name?: string;
    description?: string;
    config?: ReportConfig;
    visibility?: ReportVisibility;
  }) => await apiClient.put<ApiResponse<SavedReport>>(`/reports/${id}`, payload).then(unwrap),
  remove: async (id: string) => {
    await apiClient.delete(`/reports/${id}`);
  },
  /** A file download; the name comes from Content-Disposition (filename*). */
  export: async ({ id, ...payload }: { id: string; format: ReportFormat; from?: string; to?: string }) =>
    await apiClient
      .post<Blob>(`/reports/${id}/export`, payload, { responseType: "blob" })
      .then(async (res) => {
        const fileName = getFileNameFromContentDispositionHeader(res.headers["content-disposition"]);
        await downloadDocumentFile(res.data, fileName);
      }),
  schedules: async (id: string) =>
    await apiClient.get<ApiResponse<ReportSchedule[]>>(`/reports/${id}/schedules`).then(unwrap),
  addSchedule: async ({ id, ...payload }: SchedulePayload & { id: string }) =>
    await apiClient
      .post<ApiResponse<ReportSchedule>>(`/reports/${id}/schedule`, payload)
      .then(unwrap),
  /** Only the fields sent change. */
  updateSchedule: async ({ scheduleId, ...payload }: Partial<SchedulePayload> & { scheduleId: string }) =>
    await apiClient
      .put<ApiResponse<ReportSchedule>>(`/reports/schedules/${scheduleId}`, payload)
      .then(unwrap),
  pauseSchedule: async (scheduleId: string) =>
    await apiClient
      .post<ApiResponse<ReportSchedule>>(`/reports/schedules/${scheduleId}/pause`)
      .then(unwrap),
  resumeSchedule: async (scheduleId: string) =>
    await apiClient
      .post<ApiResponse<ReportSchedule>>(`/reports/schedules/${scheduleId}/resume`)
      .then(unwrap),
  /** Sends now without moving the next run; the result is in lastRunStatus / lastRunMessage. */
  runNow: async (scheduleId: string) =>
    await apiClient
      .post<ApiResponse<ReportSchedule>>(`/reports/schedules/${scheduleId}/run-now`)
      .then(unwrap),
  removeSchedule: async (scheduleId: string) => {
    await apiClient.delete(`/reports/schedules/${scheduleId}`);
  },
  settings: async () =>
    await apiClient.get<ApiResponse<ReportSettings>>("/reports/settings").then(unwrap),
  /** Admin only; replaces the settings. */
  updateSettings: async (payload: ReportSettings) =>
    await apiClient.put<ApiResponse<ReportSettings>>("/reports/settings", payload).then(unwrap),
};

export const inboxAPI = {
  list: async (params: { kind?: InboxKind; search?: string; page?: number; size?: number }) =>
    await apiClient
      .get<ApiResponse<PagedResponse<InboxItem>>>("/inbox", { params })
      .then(unwrap),
  unreadCount: async () =>
    await apiClient.get<ApiResponse<InboxUnread>>("/inbox/unread-count").then(unwrap),
};

/** Team chats and direct chats. */
export const conversationAPI = {
  get: async (id: string) =>
    await apiClient
      .get<ApiResponse<ConversationDetail>>(`/conversations/${id}`)
      .then(unwrap),
  messages: async ({ id, cursor }: { id: string; cursor?: MessageCursor }) =>
    await apiClient
      .get<ApiResponse<MessagePage>>(`/conversations/${id}/messages`, {
        params: { ...cursor, size: 30 },
      })
      .then(unwrap),
  send: async ({ id, content, attachmentIds }: { id: string; content: string; attachmentIds?: string[] }) =>
    await apiClient
      .post<ApiResponse<CaseMessage>>(`/conversations/${id}/messages`, { content, attachmentIds })
      .then(unwrap),
  /** The existing chat with that person (200), or a new one (201). */
  direct: async (targetUserId: string) =>
    await apiClient
      .post<ApiResponse<{ id: string }>>("/conversations/direct", { targetUserId })
      .then(unwrap),
  markReadUpTo: async ({ id, upToMessageId }: { id: string; upToMessageId: string }) =>
    await apiClient
      .post<ApiResponse<{ marked: number }>>(`/conversations/${id}/read`, { upToMessageId })
      .then(unwrap),
};

export const taskAPI = {
  /** A case's tasks, newest first (the case's team only). */
  forCase: async ({ caseId, page = 0, size = 50 }: { caseId: string; page?: number; size?: number }) =>
    await apiClient
      .get<ApiResponse<PagedResponse<Task>>>(`/cases/${caseId}/tasks`, {
        params: { page, size, topLevel: true },
      })
      .then(unwrap),
  /** Top-level tasks only; sub-tasks are listed under their parent. */
  list: async ({ view, page = 0, size = 20 }: { view: TaskView; page?: number; size?: number }) =>
    await apiClient
      .get<ApiResponse<PagedResponse<Task>>>(`/tasks/${view}`, {
        params: { page, size, topLevel: true },
      })
      .then(unwrap),
  get: async (id: string) =>
    await apiClient.get<ApiResponse<Task>>(`/tasks/${id}`).then(unwrap),
  /** In order, as one page. */
  subtasks: async (parentTaskId: string) =>
    await apiClient
      .get<ApiResponse<PagedResponse<Task>>>("/tasks", { params: { parentTaskId } })
      .then(unwrap),
  create: async (payload: CreateTaskPayload) =>
    await apiClient.post<ApiResponse<Task>>("/tasks", payload).then(unwrap),
  update: async ({ id, ...payload }: UpdateTaskPayload) =>
    await apiClient.put<ApiResponse<Task>>(`/tasks/${id}`, payload).then(unwrap),
  /** 409 OPEN_SUBTASKS for a parent with open sub-tasks; confirm completes them too. */
  setStatus: async ({ id, status, confirm }: { id: string; status: TaskStatus; confirm?: boolean }) =>
    await apiClient
      .put<ApiResponse<Task>>(`/tasks/${id}/status`, { status, confirm: !!confirm })
      .then(unwrap),
  assign: async ({ id, assigneeId }: { id: string; assigneeId: string | null }) =>
    await apiClient
      .put<ApiResponse<Task>>(`/tasks/${id}/assign`, { assigneeId })
      .then(unwrap),
  /** 409 HAS_SUBTASKS while it has sub-tasks. */
  remove: async (id: string) => {
    await apiClient.delete(`/tasks/${id}`);
  },
};

export const messageAPI = {
  /** Oldest first, the latest 30 with no cursor. */
  list: async ({
    caseId,
    cursor,
    visibility,
  }: {
    caseId: string;
    cursor?: MessageCursor;
    visibility?: MessageVisibility;
  }) =>
    await apiClient
      .get<ApiResponse<MessagePage>>(`/cases/${caseId}/messages`, {
        params: { ...cursor, visibility, size: 30 },
      })
      .then(unwrap),
  send: async ({ caseId, ...payload }: SendCaseMessagePayload) =>
    await apiClient
      .post<ApiResponse<CaseMessage>>(`/cases/${caseId}/messages`, payload)
      .then(unwrap),
  edit: async ({ id, content }: { id: string; content: string }) =>
    await apiClient
      .put<ApiResponse<CaseMessage>>(`/messages/${id}`, { content })
      .then(unwrap),
  remove: async (id: string) => {
    await apiClient.delete(`/messages/${id}`);
  },
  /** Marks everything up to that message read, for the signed-in person only. */
  markReadUpTo: async ({ caseId, upToMessageId }: { caseId: string; upToMessageId: string }) =>
    await apiClient
      .post<ApiResponse<{ marked: number }>>(`/cases/${caseId}/messages/read`, {
        upToMessageId,
      })
      .then(unwrap),
};

export const teamAPI = {
  getMembers: async (params?: TeamMemberParams) =>
    await apiClient
      .get<ApiResponse<TeamMember[]>>("/admin/users", {
        params,
      })
      .then(unwrap),
  inviteUser: async (payload: InvitePayload) =>
    await apiClient
      .post<ApiResponse<any>>("/admin/users/invite", payload)
      .then(unwrap),
  updateUserRole: async ({ id, ...rest }: { id: string; role: OrgRole }) =>
    await apiClient
      .put<ApiResponse<any>>(`/admin/users/${id}/role`, rest)
      .then(unwrap),
  activateUser: async (id: string) =>
    await apiClient
      .post<ApiResponse<any>>(`/admin/users/${id}/activate`)
      .then(unwrap),
  deactivateUser: async (id: string) =>
    await apiClient
      .post<ApiResponse<any>>(`/admin/users/${id}/deactivate`)
      .then(unwrap),
  changeUserStatus: async ({
    id,
    status,
  }: {
    id: string;
    status: UserStatus;
  }) =>
    await apiClient
      .patch<ApiResponse<any>>(`/admin/users/${id}/status`, { status })
      .then(unwrap),
  forceLogoutUser: async (id: string) =>
    await apiClient
      .post<ApiResponse<any>>(`/admin/users/${id}/force-logout`)
      .then(unwrap),
  acceptInvite: async (payload: AcceptInvitationPayload) =>
    await apiClient
      .post<ApiResponse<AuthResponse>>("/auth/invitation/accept", payload)
      .then(unwrap),
};

export const eventsAPI = {
  getEvents: async (params?: { from?: string; to?: string }) =>
    await apiClient
      .get<ApiResponse<Event[]>>("/calendar/events", {
        params,
      })
      .then(unwrap),
  createEvent: async (payload: EventPayload) =>
    await apiClient
      .post<ApiResponse<Event>>("/calendar/events", payload)
      .then(unwrap),
  updateEvent: async ({
    eventId,
    ...payload
  }: { eventId: string } & Partial<EventPayload>) =>
    await apiClient
      .put<ApiResponse<Event>>(`/calendar/events/${eventId}`, payload)
      .then(unwrap),
  deleteEvent: async (eventId: string) =>
    await apiClient
      .delete<ApiResponse<{ message: string }>>(`/calendar/events/${eventId}`)
      .then(unwrap),
};

export const notificationAPI = {
  getNotifications: async (params?: {
    page?: number;
    size?: number;
    unreadOnly?: boolean;
  }) =>
    await apiClient
      .get<ApiResponse<PagedResponse<Notification>>>(
        isClientRole() ? "/client/notifications" : "/notifications",
        {
          params,
        },
      )
      .then(unwrap),
  getUnreadCount: async () =>
    await apiClient
      .get<
        ApiResponse<number>
      >(isClientRole() ? "/client/notifications/unread-count" : "/notifications/unread-count")
      .then(unwrap),
  markAsRead: async (notificationId: string) =>
    await apiClient
      .post<
        ApiResponse<{ message: string }>
      >(`${isClientRole() ? "/client/notifications" : "/notifications"}/${notificationId}/read`)
      .then(unwrap),
  markAllAsRead: async () =>
    await apiClient
      .post<
        ApiResponse<{ message: string }>
      >(isClientRole() ? "/client/notifications/read-all" : "/notifications/read-all")
      .then(unwrap),
  /** Staff only: which notifications exist and which of them can be turned off. */
  types: async () =>
    await apiClient.get<ApiResponse<NotificationTypeInfo[]>>("/notifications/types").then(unwrap),
  preferences: async () =>
    await apiClient
      .get<ApiResponse<NotificationPreferences>>("/notifications/preferences")
      .then(unwrap),
  /** Sends only what changed; the backend keeps the rest. */
  updatePreferences: async (patch: NotificationPreferencesPatch) =>
    await apiClient
      .patch<ApiResponse<NotificationPreferences>>("/notifications/preferences", patch)
      .then(unwrap),
};

export const hearingAPI = {
  getHearings: async (params?: HearingParams) =>
    await apiClient
      .get<ApiResponse<PagedResponse<Hearing>>>("/hearings", { params })
      .then(unwrap),
  getHearingDetails: async (hearingId: string) =>
    await apiClient
      .get<ApiResponse<Hearing>>(`/hearings/${hearingId}`)
      .then(unwrap),
  createHearing: async (payload: HearingPayload) =>
    await apiClient
      .post<ApiResponse<Hearing>>("/hearings", payload)
      .then(unwrap),
  reschedule: async ({
    id,
    ...payload
  }: {
    id: string;
    newDate: string;
    reason: string;
  }) =>
    await apiClient
      .post<ApiResponse<Hearing>>(`/hearings/${id}/reschedule`, payload)
      .then(unwrap),
  recordOutcome: async ({
    id,
    ...payload
  }: {
    id: string;
    outcomeType: string;
    description: string;
  }) =>
    await apiClient
      .post<ApiResponse<Hearing>>(`/hearings/${id}/outcome`, payload)
      .then(unwrap),
  cancel: async ({ id, ...payload }: { id: string; reason: string }) =>
    await apiClient
      .post<ApiResponse<Hearing>>(`/hearings/${id}/cancel`, payload)
      .then(unwrap),
  /** Whether clients see the hearing, get reminders, and when. */
  updateClientSettings: async ({ id, ...payload }: HearingClientSettingsPayload & { id: string }) =>
    await apiClient
      .patch<ApiResponse<Hearing>>(`/hearings/${id}/client-settings`, payload)
      .then(unwrap),
  markAsHeld: async (id: string) =>
    await apiClient
      .post<ApiResponse<Hearing>>(`/hearings/${id}/held`)
      .then(unwrap),
  delete: async (id: string) =>
    await apiClient
      .delete<ApiResponse<{ message: string }>>(`/hearings/${id}`)
      .then(unwrap),
};

export const dashboardAPI = {
  getDashboard: async () =>
    await apiClient
      .get<
        ApiResponse<DashboardResponse>
      >(isClientRole() ? "/client/dashboard" : "/admin/dashboard")
      .then(unwrap),
};

// Repeated params go out as ?status=A&status=B, which is what Spring binds to a list.
const repeatParams = { indexes: null };

/** Saves a file response using the server's Content-Disposition filename. */
const saveFileResponse = async (res: {
  data: Blob;
  headers: Record<string, unknown>;
}) => {
  const fileName = getFileNameFromContentDispositionHeader(
    (res.headers["content-disposition"] as string | undefined) ?? null,
  );
  await downloadDocumentFile(res.data, fileName);
};

/**
 * With responseType "blob", an error body arrives as a Blob too, so the backend's
 * message would be lost. Turn it back into JSON so normalizeApiError can read it.
 */
const readBlobError = async (error: unknown): Promise<never> => {
  const response = (error as { response?: { data?: unknown } })?.response;
  if (response?.data instanceof Blob) {
    try {
      response.data = JSON.parse(await response.data.text());
    } catch {
      // Not JSON; keep the original error.
    }
  }
  throw error;
};

export const invoiceAPI = {
  getInvoices: async (params?: InvoiceParams) =>
    await apiClient
      .get<ApiResponse<PagedResponse<Invoice>>>("/invoices", {
        params,
        paramsSerializer: repeatParams,
      })
      .then(unwrap),
  getCaseInvoices: async ({
    caseId,
    ...params
  }: {
    caseId: string;
    page?: number;
    size?: number;
  }) =>
    await apiClient
      .get<
        ApiResponse<PagedResponse<Invoice>>
      >(`/cases/${caseId}/invoices`, { params })
      .then(unwrap),
  getInvoice: async (id: string) =>
    await apiClient.get<ApiResponse<Invoice>>(`/invoices/${id}`).then(unwrap),
  getSummary: async (caseId?: string) =>
    await apiClient
      .get<
        ApiResponse<InvoiceSummary[]>
      >("/invoices/summary", { params: { caseId } })
      .then(unwrap),
  getUnbilled: async ({
    caseId,
    ...params
  }: {
    caseId: string;
    from?: string;
    to?: string;
  }) =>
    await apiClient
      .get<
        ApiResponse<UnbilledWork>
      >(`/cases/${caseId}/unbilled`, { params })
      .then(unwrap),
  getHistory: async (id: string) =>
    await apiClient
      .get<ApiResponse<InvoiceHistoryEntry[]>>(`/invoices/${id}/history`)
      .then(unwrap),
  getPayments: async (id: string) =>
    await apiClient
      .get<
        ApiResponse<PaymentAllocation[]>
      >(`/payment-allocations/by-invoice/${id}`)
      .then(unwrap),
  generate: async ({ caseId, ...payload }: GenerateInvoicePayload) =>
    await apiClient
      .post<
        ApiResponse<Invoice>
      >(`/cases/${caseId}/invoices/generate`, payload)
      .then(unwrap),
  update: async ({ id, ...payload }: UpdateInvoicePayload & { id: string }) =>
    await apiClient
      .put<ApiResponse<Invoice>>(`/invoices/${id}`, payload)
      .then(unwrap),
  addLine: async ({ id, ...payload }: InvoiceLinePayload & { id: string }) =>
    await apiClient
      .post<ApiResponse<Invoice>>(`/invoices/${id}/line-items`, payload)
      .then(unwrap),
  updateLine: async ({
    id,
    lineId,
    ...payload
  }: InvoiceLinePayload & { id: string; lineId: string }) =>
    await apiClient
      .put<
        ApiResponse<Invoice>
      >(`/invoices/${id}/line-items/${lineId}`, payload)
      .then(unwrap),
  removeLine: async ({ id, lineId }: { id: string; lineId: string }) =>
    await apiClient
      .delete<ApiResponse<Invoice>>(`/invoices/${id}/line-items/${lineId}`)
      .then(unwrap),
  submitForReview: async (id: string) =>
    await apiClient
      .post<ApiResponse<Invoice>>(`/invoices/${id}/submit-for-review`)
      .then(unwrap),
  approve: async (id: string) =>
    await apiClient
      .post<ApiResponse<Invoice>>(`/invoices/${id}/approve`)
      .then(unwrap),
  returnToDraft: async (id: string) =>
    await apiClient
      .post<ApiResponse<Invoice>>(`/invoices/${id}/return-to-draft`)
      .then(unwrap),
  send: async (id: string) =>
    await apiClient
      .post<ApiResponse<Invoice>>(`/invoices/${id}/send`)
      .then(unwrap),
  cancel: async ({ id, reason }: { id: string; reason?: string }) =>
    await apiClient
      .post<ApiResponse<Invoice>>(`/invoices/${id}/cancel`, { reason })
      .then(unwrap),
  void: async ({ id, reason }: { id: string; reason?: string }) =>
    await apiClient
      .post<ApiResponse<Invoice>>(`/invoices/${id}/void`, { reason })
      .then(unwrap),
  recordPayment: async ({
    id,
    ...payload
  }: RecordPaymentPayload & { id: string }) =>
    await apiClient
      .post<ApiResponse<Invoice>>(`/invoices/${id}/pay`, payload)
      .then(unwrap),
  creditMemo: async ({
    id,
    ...payload
  }: {
    id: string;
    amount: number;
    reason: string;
  }) =>
    await apiClient
      .post<ApiResponse<Invoice>>(`/invoices/${id}/credit-memo`, payload)
      .then(unwrap),
  downloadPdf: async (id: string) =>
    await apiClient
      .get<Blob>(`/invoices/${id}/download`, { responseType: "blob" })
      .then(saveFileResponse, readBlobError),
  exportLedes: async (id: string) =>
    await apiClient
      .get<Blob>(`/invoices/${id}/export`, {
        params: { format: "ledes98b" },
        responseType: "blob",
      })
      .then(saveFileResponse, readBlobError),
};

export const creditNoteAPI = {
  getCreditNotes: async (params?: CreditNoteParams) =>
    await apiClient
      .get<ApiResponse<PagedResponse<CreditNote>>>("/credit-notes", {
        params,
        paramsSerializer: repeatParams,
      })
      .then(unwrap),
  create: async (payload: CreditNotePayload) =>
    await apiClient
      .post<ApiResponse<CreditNote>>("/credit-notes", payload)
      .then(unwrap),
  approve: async (id: string) =>
    await apiClient
      .post<ApiResponse<CreditNote>>(`/credit-notes/${id}/approve`)
      .then(unwrap),
  apply: async (id: string) =>
    await apiClient
      .post<ApiResponse<CreditNote>>(`/credit-notes/${id}/apply`)
      .then(unwrap),
  void: async (id: string) =>
    await apiClient
      .post<ApiResponse<CreditNote>>(`/credit-notes/${id}/void`)
      .then(unwrap),
  cancel: async (id: string) =>
    await apiClient
      .post<ApiResponse<CreditNote>>(`/credit-notes/${id}/cancel`)
      .then(unwrap),
};

export const writeOffAPI = {
  getWriteOffs: async (params?: WriteOffParams) =>
    await apiClient
      .get<ApiResponse<PagedResponse<WriteOff>>>("/write-offs", {
        params,
        paramsSerializer: repeatParams,
      })
      .then(unwrap),
  approve: async (id: string) =>
    await apiClient
      .post<ApiResponse<WriteOff>>(`/write-offs/${id}/approve`)
      .then(unwrap),
  /** Takes the amount off the invoice. */
  apply: async (id: string) =>
    await apiClient
      .post<ApiResponse<WriteOff>>(`/write-offs/${id}/apply`)
      .then(unwrap),
  reject: async (id: string) =>
    await apiClient
      .post<ApiResponse<WriteOff>>(`/write-offs/${id}/reject`)
      .then(unwrap),
  /** Starts a write-off (PENDING). It comes off the invoice only once approved and applied. */
  create: async (payload: WriteOffPayload) =>
    await apiClient
      .post<ApiResponse<WriteOff>>("/write-offs", payload)
      .then(unwrap),
};

export const billingSettingsAPI = {
  /** 404 until the firm saves its profile for the first time; returns null then. */
  getProfile: async () =>
    await apiClient
      .get<ApiResponse<BillingProfile>>("/billing-profile")
      .then(unwrap)
      .catch((error) => {
        if (error?.response?.status === 404) return null;
        throw error;
      }),
  saveProfile: async (payload: BillingProfilePayload) =>
    await apiClient
      .put<ApiResponse<BillingProfile>>("/billing-profile", payload)
      .then(unwrap),
  /** 404 when the case has no policy of its own; returns null then. */
  getCasePolicy: async (caseId: string) =>
    await apiClient
      .get<
        ApiResponse<CaseBillingPolicy>
      >(`/case-billing-policies/by-case/${caseId}`)
      .then(unwrap)
      .catch((error) => {
        if (error?.response?.status === 404) return null;
        throw error;
      }),
  getUserRates: async () =>
    await apiClient.get<ApiResponse<UserRate[]>>("/billing/user-rates").then(unwrap),
  /** null removes the person's rate. */
  setUserRate: async ({ userId, hourlyRate }: { userId: string; hourlyRate: number | null }) =>
    await apiClient
      .put<ApiResponse<UserRate>>(`/billing/user-rates/${userId}`, { hourlyRate })
      .then(unwrap),
  saveCasePolicy: async (payload: CaseBillingPolicyPayload) =>
    await apiClient
      .post<ApiResponse<CaseBillingPolicy>>("/case-billing-policies", payload)
      .then(unwrap),
};

/** 201 means the money moved; 202 means it's waiting for a second person's approval. */
const toPaymentResult = (res: {
  status: number;
  data: ApiResponse<unknown>;
}): TrustPaymentResult =>
  res.status === 202
    ? {
        kind: "awaiting-approval",
        approval: res.data.data as TrustPaymentApproval,
      }
    : { kind: "posted", transaction: res.data.data as TrustTransaction };

export const trustAPI = {
  // Accounts
  getAccounts: async () =>
    await apiClient
      .get<ApiResponse<TrustAccount[]>>("/trust/accounts")
      .then(unwrap),
  createAccount: async (payload: TrustAccountPayload) =>
    await apiClient
      .post<ApiResponse<TrustAccount>>("/trust/accounts", payload)
      .then(unwrap),
  updateAccount: async ({
    id,
    ...payload
  }: Partial<TrustAccountPayload> & { id: string }) =>
    await apiClient
      .put<ApiResponse<TrustAccount>>(`/trust/accounts/${id}`, payload)
      .then(unwrap),
  closeAccount: async (id: string) =>
    await apiClient
      .post<ApiResponse<TrustAccount>>(`/trust/accounts/${id}/close`)
      .then(unwrap),
  getSummary: async (caseId?: string) =>
    await apiClient
      .get<ApiResponse<TrustSummary[]>>("/trust/summary", { params: { caseId } })
      .then(unwrap),
  getRules: async (accountId?: string) =>
    await apiClient
      .get<ApiResponse<TrustRules>>("/trust/rules", { params: { accountId } })
      .then(unwrap),
  getCollection: async (accountId: string) =>
    await apiClient
      .get<
        ApiResponse<TrustCollection>
      >(`/trust/accounts/${accountId}/online-collection`)
      .then(unwrap),
  requestCollection: async (accountId: string) =>
    await apiClient
      .post<
        ApiResponse<TrustCollection>
      >(`/trust/accounts/${accountId}/online-collection`)
      .then(unwrap),
  stopCollection: async (accountId: string) =>
    await apiClient
      .delete<
        ApiResponse<TrustCollection>
      >(`/trust/accounts/${accountId}/online-collection`)
      .then(unwrap),

  // Client ledgers
  getLedgers: async (params?: TrustLedgerParams) =>
    await apiClient
      .get<ApiResponse<PagedResponse<TrustLedger>>>("/trust/subledgers", {
        params,
      })
      .then(unwrap),
  getLedger: async (id: string) =>
    await apiClient
      .get<ApiResponse<TrustLedger>>(`/trust/subledgers/${id}`)
      .then(unwrap),
  createLedger: async (payload: TrustLedgerPayload) =>
    await apiClient
      .post<ApiResponse<TrustLedger>>("/trust/subledgers", payload)
      .then(unwrap),
  closeLedger: async (id: string) =>
    await apiClient
      .post<ApiResponse<TrustLedger>>(`/trust/subledgers/${id}/close`)
      .then(unwrap),
  downloadStatement: async ({
    id,
    ...params
  }: {
    id: string;
    from?: string;
    to?: string;
  }) =>
    await apiClient
      .get<Blob>(`/trust/subledgers/${id}/statement/pdf`, {
        params,
        responseType: "blob",
      })
      .then(saveFileResponse, readBlobError),

  // Transactions
  getTransactions: async ({
    subledgerId,
    ...params
  }: TrustTransactionParams & { subledgerId: string }) =>
    await apiClient
      .get<ApiResponse<PagedResponse<TrustTransaction>>>("/trust/transactions", {
        params: { subledgerId, ...params },
        paramsSerializer: repeatParams,
      })
      .then(unwrap),
  getCashBook: async ({
    accountId,
    ...params
  }: TrustTransactionParams & { accountId: string }) =>
    await apiClient
      .get<
        ApiResponse<PagedResponse<TrustTransaction>>
      >(`/trust/accounts/${accountId}/transactions`, {
        params,
        paramsSerializer: repeatParams,
      })
      .then(unwrap),
  recordTransaction: async (payload: TrustTransactionPayload) =>
    await apiClient
      .post<ApiResponse<unknown>>("/trust/transactions", payload)
      .then(toPaymentResult),
  payInvoice: async (payload: TrustFeeTransferPayload) =>
    await apiClient
      .post<ApiResponse<unknown>>("/trust/fee-transfers", payload)
      .then(toPaymentResult),
  transfer: async (payload: TrustTransferPayload) =>
    await apiClient
      .post<ApiResponse<TrustTransaction[]>>("/trust/transfers", payload)
      .then(unwrap),
  reverse: async ({ id, reason }: { id: string; reason: string }) =>
    await apiClient
      .post<
        ApiResponse<TrustTransaction>
      >(`/trust/transactions/${id}/reverse`, { reason })
      .then(unwrap),

  // Holds
  getHolds: async (params?: TrustHoldParams) =>
    await apiClient
      .get<ApiResponse<PagedResponse<TrustHold>>>("/trust/holds", {
        params,
        paramsSerializer: repeatParams,
      })
      .then(unwrap),
  placeHold: async (payload: {
    subledgerId: string;
    amount: number;
    releaseCondition: string;
  }) =>
    await apiClient
      .post<ApiResponse<TrustHold>>("/trust/holds", payload)
      .then(unwrap),
  requestHoldRelease: async ({ id, note }: { id: string; note?: string }) =>
    await apiClient
      .post<
        ApiResponse<TrustHold>
      >(`/trust/holds/${id}/request-release`, { note })
      .then(unwrap),
  approveHoldRelease: async (id: string) =>
    await apiClient
      .post<ApiResponse<TrustHold>>(`/trust/holds/${id}/approve-release`)
      .then(unwrap),
  rejectHoldRelease: async ({ id, note }: { id: string; note?: string }) =>
    await apiClient
      .post<ApiResponse<TrustHold>>(`/trust/holds/${id}/reject-release`, {
        note,
      })
      .then(unwrap),

  // Funding requests (clients paying into trust online)
  getFundingRequests: async (params?: TrustFundingParams) =>
    await apiClient
      .get<
        ApiResponse<PagedResponse<TrustFundingRequest>>
      >("/trust/funding-requests", {
        params,
        paramsSerializer: repeatParams,
      })
      .then(unwrap),
  requestFunding: async (payload: {
    subledgerId: string;
    amount: number;
    purpose: string;
    holdCondition?: string;
  }) =>
    await apiClient
      .post<
        ApiResponse<TrustFundingRequest>
      >("/trust/funding-requests", payload)
      .then(unwrap),
  cancelFunding: async (id: string) =>
    await apiClient
      .post<
        ApiResponse<TrustFundingRequest>
      >(`/trust/funding-requests/${id}/cancel`)
      .then(unwrap),
  resendFundingNotice: async (id: string) =>
    await apiClient
      .post<ApiResponse<unknown>>(`/trust/funding-requests/${id}/client-notice`)
      .then(unwrap),

  // Payments waiting for a second person
  getApprovals: async (params?: TrustApprovalParams) =>
    await apiClient
      .get<
        ApiResponse<PagedResponse<TrustPaymentApproval>>
      >("/trust/payment-approvals", {
        params,
        paramsSerializer: repeatParams,
      })
      .then(unwrap),
  approvePayment: async (id: string) =>
    await apiClient
      .post<
        ApiResponse<TrustPaymentApproval>
      >(`/trust/payment-approvals/${id}/approve`)
      .then(unwrap),
  rejectPayment: async ({ id, note }: { id: string; note?: string }) =>
    await apiClient
      .post<
        ApiResponse<TrustPaymentApproval>
      >(`/trust/payment-approvals/${id}/reject`, { note })
      .then(unwrap),
  cancelPayment: async (id: string) =>
    await apiClient
      .post<
        ApiResponse<TrustPaymentApproval>
      >(`/trust/payment-approvals/${id}/cancel`)
      .then(unwrap),

  // Reconciliation
  getSettings: async () =>
    await apiClient.get<ApiResponse<TrustSettings>>("/trust/settings").then(unwrap),
  saveSettings: async (payload: { reconciliationIntervalDays: number | null }) =>
    await apiClient
      .put<ApiResponse<TrustSettings>>("/trust/settings", payload)
      .then(unwrap),
  getInTransit: async ({ accountId, asOf }: { accountId: string; asOf?: string }) =>
    await apiClient
      .get<
        ApiResponse<TrustInTransit[]>
      >(`/trust/accounts/${accountId}/in-transit`, { params: { asOf } })
      .then(unwrap),
  getReconciliations: async ({
    accountId,
    ...params
  }: {
    accountId: string;
    page?: number;
    size?: number;
  }) =>
    await apiClient
      .get<
        ApiResponse<PagedResponse<TrustReconciliation>>
      >(`/trust/accounts/${accountId}/reconciliations`, { params })
      .then(unwrap),
  getReconciliation: async (id: string) =>
    await apiClient
      .get<ApiResponse<TrustReconciliation>>(`/trust/reconciliations/${id}`)
      .then(unwrap),
  reconcile: async ({
    accountId,
    ...payload
  }: TrustReconcilePayload & { accountId: string }) =>
    await apiClient
      .post<
        ApiResponse<TrustReconciliation>
      >(`/trust/accounts/${accountId}/reconciliations`, payload)
      .then(unwrap),
  signOff: async (id: string) =>
    await apiClient
      .post<
        ApiResponse<TrustReconciliation>
      >(`/trust/reconciliations/${id}/sign-off`)
      .then(unwrap),
};

export const timeAPI = {
  /** Firm-wide for admins and finance; the user's own cases for everyone else. */
  getAll: async (params?: WorkParams) =>
    await apiClient
      .get<ApiResponse<PagedResponse<TimeEntry>>>("/time-entries", {
        params,
        paramsSerializer: repeatParams,
      })
      .then(unwrap),
  getByUser: async (params?: { from?: string; to?: string }) =>
    await apiClient
      .get<ApiResponse<TimeByUser[]>>("/time-entries/summary/by-user", { params })
      .then(unwrap),
  getMine: async (params?: WorkParams) =>
    await apiClient
      .get<ApiResponse<PagedResponse<TimeEntry>>>("/time-entries/mine", {
        params,
        paramsSerializer: repeatParams,
      })
      .then(unwrap),
  getAwaitingApproval: async (params?: WorkParams) =>
    await apiClient
      .get<
        ApiResponse<PagedResponse<TimeEntry>>
      >("/time-entries/awaiting-approval", { params })
      .then(unwrap),
  getCaseEntries: async ({ caseId, ...params }: WorkParams & { caseId: string }) =>
    await apiClient
      .get<
        ApiResponse<PagedResponse<TimeEntry>>
      >(`/cases/${caseId}/time-entries`, {
        params,
        paramsSerializer: repeatParams,
      })
      .then(unwrap),
  getSummary: async (params?: { from?: string; to?: string; userId?: string }) =>
    await apiClient
      .get<ApiResponse<TimeSummary>>("/time-entries/summary", { params })
      .then(unwrap),
  create: async ({ caseId, ...payload }: TimeEntryPayload & { caseId: string }) =>
    await apiClient
      .post<ApiResponse<TimeEntry>>(`/cases/${caseId}/time-entries`, payload)
      .then(unwrap),
  update: async ({ id, ...payload }: TimeEntryPayload & { id: string }) =>
    await apiClient
      .put<ApiResponse<TimeEntry>>(`/time-entries/${id}`, payload)
      .then(unwrap),
  remove: async (id: string) =>
    await apiClient.delete<ApiResponse<unknown>>(`/time-entries/${id}`).then(unwrap),
  submit: async (id: string) =>
    await apiClient
      .post<ApiResponse<TimeEntry>>(`/time-entries/${id}/submit`)
      .then(unwrap),
  approve: async (id: string) =>
    await apiClient
      .post<ApiResponse<TimeEntry>>(`/time-entries/${id}/approve`)
      .then(unwrap),
  /** Sends it back to its author as a draft (or, for the author, withdraws it). */
  reject: async ({ id, reason }: { id: string; reason: string }) =>
    await apiClient
      .post<ApiResponse<TimeEntry>>(`/time-entries/${id}/reject`, { reason })
      .then(unwrap),
};

export const expenseAPI = {
  getAll: async (params?: WorkParams) =>
    await apiClient
      .get<ApiResponse<PagedResponse<Expense>>>("/expenses", {
        params,
        paramsSerializer: repeatParams,
      })
      .then(unwrap),
  getMine: async (params?: WorkParams) =>
    await apiClient
      .get<ApiResponse<PagedResponse<Expense>>>("/expenses/mine", {
        params,
        paramsSerializer: repeatParams,
      })
      .then(unwrap),
  getAwaitingApproval: async (params?: WorkParams) =>
    await apiClient
      .get<
        ApiResponse<PagedResponse<Expense>>
      >("/expenses/awaiting-approval", { params })
      .then(unwrap),
  getCaseExpenses: async ({ caseId, ...params }: WorkParams & { caseId: string }) =>
    await apiClient
      .get<ApiResponse<PagedResponse<Expense>>>(`/cases/${caseId}/expenses`, {
        params,
        paramsSerializer: repeatParams,
      })
      .then(unwrap),
  create: async ({ caseId, ...payload }: ExpensePayload & { caseId: string }) =>
    await apiClient
      .post<ApiResponse<Expense>>(`/cases/${caseId}/expenses`, payload)
      .then(unwrap),
  update: async ({ id, ...payload }: Partial<ExpensePayload> & { id: string }) =>
    await apiClient
      .put<ApiResponse<Expense>>(`/expenses/${id}`, payload)
      .then(unwrap),
  remove: async (id: string) =>
    await apiClient.delete<ApiResponse<unknown>>(`/expenses/${id}`).then(unwrap),
  submit: async (id: string) =>
    await apiClient.post<ApiResponse<Expense>>(`/expenses/${id}/submit`).then(unwrap),
  approve: async (id: string) =>
    await apiClient.post<ApiResponse<Expense>>(`/expenses/${id}/approve`).then(unwrap),
  reject: async ({ id, reason }: { id: string; reason: string }) =>
    await apiClient
      .post<ApiResponse<Expense>>(`/expenses/${id}/reject`, { reason })
      .then(unwrap),
  /** PDF or image, up to 10 MB; drafts only. */
  attachReceipt: async ({ id, file }: { id: string; file: File }) => {
    const form = new FormData();
    form.append("file", file);
    return await apiClient
      .post<ApiResponse<Expense>>(`/expenses/${id}/receipt`, form)
      .then(unwrap);
  },
  removeReceipt: async (id: string) =>
    await apiClient
      .delete<ApiResponse<Expense>>(`/expenses/${id}/receipt`)
      .then(unwrap),
};

/** The firm's own payment application. Changes are for the firm's super admin only. */
export const merchantAPI = {
  get: async (orgId: string) =>
    await apiClient
      .get<ApiResponse<Merchant | null>>(`/organizations/${orgId}/merchant`)
      .then(unwrap),
  documentTypes: async (orgId: string) =>
    await apiClient
      .get<ApiResponse<KycDocumentTypeInfo[]>>(
        `/organizations/${orgId}/merchant/kyc/document-types`,
      )
      .then(unwrap),
  saveBusinessInfo: async ({ orgId, ...payload }: BusinessInfoPayload & { orgId: string }) =>
    await apiClient
      .post<ApiResponse<Merchant>>(`/organizations/${orgId}/merchant/business-info`, payload)
      .then(unwrap),
  /** PDF, JPEG or PNG up to 10 MB, while the application is still being filled in. */
  uploadDocument: async ({
    orgId,
    documentType,
    file,
  }: {
    orgId: string;
    documentType: KycDocumentType;
    file: File;
  }) => {
    const form = new FormData();
    form.append("documentType", documentType);
    form.append("file", file);
    return await apiClient
      .post<ApiResponse<Merchant>>(`/organizations/${orgId}/merchant/kyc/documents`, form)
      .then(unwrap);
  },
  removeDocument: async ({ orgId, id }: { orgId: string; id: string }) =>
    await apiClient
      .delete<ApiResponse<Merchant>>(`/organizations/${orgId}/merchant/kyc/documents/${id}`)
      .then(unwrap),
  downloadDocument: async ({ orgId, id }: { orgId: string; id: string }) =>
    await apiClient
      .get<Blob>(`/organizations/${orgId}/merchant/kyc/documents/${id}/file`, {
        responseType: "blob",
      })
      .then(saveFileResponse, readBlobError),
  /** Submits, or resubmits after a rejection. 400 KYC_DOCUMENTS_MISSING until every required file is in. */
  submit: async (orgId: string) =>
    await apiClient
      .post<ApiResponse<Merchant>>(`/organizations/${orgId}/merchant/submit`)
      .then(unwrap),
  /** Before approval this applies at once; after, it becomes a change for the platform to approve. */
  updateSettlement: async ({ orgId, ...payload }: SettlementPayload & { orgId: string }) =>
    await apiClient
      .put<ApiResponse<Merchant>>(`/organizations/${orgId}/merchant/settlement`, payload)
      .then(unwrap),
  cancelSettlementChange: async (orgId: string) =>
    await apiClient
      .delete<ApiResponse<Merchant>>(`/organizations/${orgId}/merchant/settlement-change`)
      .then(unwrap),
};

/** LegalConnect's own review of firms' payment applications (platform staff only). */
export const platformAPI = {
  merchants: async (params: { status?: string; page?: number; size?: number }) =>
    await apiClient
      .get<ApiResponse<PagedResponse<Merchant>>>("/admin/platform/merchants", { params })
      .then(unwrap),
  merchant: async (orgId: string) =>
    await apiClient
      .get<ApiResponse<Merchant>>(`/admin/platform/organizations/${orgId}/merchant`)
      .then(unwrap),
  approve: async (orgId: string) =>
    await apiClient
      .post<ApiResponse<Merchant>>(`/admin/platform/organizations/${orgId}/merchant/approve`)
      .then(unwrap),
  reject: async ({ orgId, reason }: { orgId: string; reason: string }) =>
    await apiClient
      .post<ApiResponse<Merchant>>(`/admin/platform/organizations/${orgId}/merchant/reject`, {
        reason,
      })
      .then(unwrap),
  recordSettlementRef: async ({
    orgId,
    providerSettlementRef,
  }: {
    orgId: string;
    providerSettlementRef: string;
  }) =>
    await apiClient
      .put<ApiResponse<Merchant>>(
        `/admin/platform/organizations/${orgId}/merchant/settlement-account`,
        { providerSettlementRef },
      )
      .then(unwrap),
  activateSandbox: async (orgId: string) =>
    await apiClient
      .post<ApiResponse<Merchant>>(
        `/admin/platform/organizations/${orgId}/merchant/activate-sandbox`,
      )
      .then(unwrap),
  promoteProduction: async (orgId: string) =>
    await apiClient
      .post<ApiResponse<Merchant>>(
        `/admin/platform/organizations/${orgId}/merchant/promote-production`,
      )
      .then(unwrap),
  downloadDocument: async ({ orgId, id }: { orgId: string; id: string }) =>
    await apiClient
      .get<Blob>(`/admin/platform/organizations/${orgId}/merchant/kyc/documents/${id}/file`, {
        responseType: "blob",
      })
      .then(saveFileResponse, readBlobError),
  settlementChanges: async (params: { status?: string; page?: number; size?: number }) =>
    await apiClient
      .get<ApiResponse<PagedResponse<SettlementChange>>>(
        "/admin/platform/merchants/settlement-changes",
        { params },
      )
      .then(unwrap),
  /** Pass providerSettlementRef only if Credo issued a new service code for the new account. */
  approveSettlementChange: async ({
    orgId,
    providerSettlementRef,
  }: {
    orgId: string;
    providerSettlementRef?: string;
  }) =>
    await apiClient
      .post<ApiResponse<Merchant>>(
        `/admin/platform/organizations/${orgId}/merchant/settlement-change/approve`,
        providerSettlementRef ? { providerSettlementRef } : {},
      )
      .then(unwrap),
  rejectSettlementChange: async ({ orgId, reason }: { orgId: string; reason: string }) =>
    await apiClient
      .post<ApiResponse<Merchant>>(
        `/admin/platform/organizations/${orgId}/merchant/settlement-change/reject`,
        { reason },
      )
      .then(unwrap),
  trustCollectionRequests: async () =>
    await apiClient
      .get<ApiResponse<TrustCollectionRequest[]>>("/admin/platform/trust-collection-requests")
      .then(unwrap),
  activateTrustCollection: async ({ id, serviceCode }: { id: string; serviceCode: string }) =>
    await apiClient
      .put<ApiResponse<TrustCollectionRequest>>(
        `/admin/platform/trust-accounts/${id}/online-collection`,
        { serviceCode },
      )
      .then(unwrap),
};

/** The signed-in person's own account: profile, password, two-factor and sessions. */
export const accountAPI = {
  me: async () => await apiClient.get<ApiResponse<UserInfo>>("/auth/me").then(unwrap),
  profile: async (userId: string) =>
    await apiClient.get<ApiResponse<MyProfile>>(`/users/${userId}/profile`).then(unwrap),
  updateProfile: async ({ userId, ...payload }: ProfilePayload & { userId: string }) =>
    await apiClient
      .put<ApiResponse<MyProfile>>(`/users/${userId}/profile`, payload)
      .then(unwrap),
  /** JPEG or PNG, up to 5 MB. */
  uploadPhoto: async ({ userId, file }: { userId: string; file: File }) => {
    const form = new FormData();
    form.append("file", file);
    return await apiClient
      .post<ApiResponse<MyProfile>>(`/users/${userId}/profile/photo`, form)
      .then(unwrap);
  },
  removePhoto: async (userId: string) =>
    await apiClient
      .delete<ApiResponse<MyProfile>>(`/users/${userId}/profile/photo`)
      .then(unwrap),
  lawyerProfile: async (userId: string) =>
    await apiClient
      .get<ApiResponse<LawyerProfile>>(`/users/${userId}/lawyer-profile`)
      .then(unwrap),
  saveLawyerProfile: async ({ userId, ...payload }: LawyerProfilePayload & { userId: string }) =>
    await apiClient
      .put<ApiResponse<LawyerProfile>>(`/users/${userId}/lawyer-profile`, payload)
      .then(unwrap),
  /** Signs out the person's other sessions; this one stays. */
  changePassword: async (payload: { currentPassword: string; newPassword: string }) =>
    await apiClient.post<ApiResponse<unknown>>("/auth/password/change", payload).then(unwrap),
  mfaStatus: async () =>
    await apiClient.get<ApiResponse<MfaStatus>>("/auth/mfa/status").then(unwrap),
  mfaEnroll: async () =>
    await apiClient
      .post<ApiResponse<MfaEnrollment>>("/auth/mfa/enroll", { type: "totp" })
      .then(unwrap),
  mfaVerify: async (code: string) =>
    await apiClient
      .post<ApiResponse<MfaVerifyResult>>("/auth/mfa/verify", { code })
      .then(unwrap),
  mfaDisable: async (payload: { currentPassword: string; code: string }) =>
    await apiClient.post<ApiResponse<unknown>>("/auth/mfa/disable", payload).then(unwrap),
  regenerateBackupCodes: async (code: string) =>
    await apiClient
      .post<ApiResponse<BackupCodes>>("/auth/mfa/backup-codes/regenerate", { code })
      .then(unwrap),
  sessions: async () =>
    await apiClient.get<ApiResponse<Session[]>>("/auth/sessions").then(unwrap),
  signOutSession: async (id: string) =>
    await apiClient.delete<ApiResponse<unknown>>(`/auth/sessions/${id}`).then(unwrap),
  requestEmailChange: async (payload: { newEmail: string; currentPassword: string }) =>
    await apiClient.post<ApiResponse<unknown>>("/users/me/email-change", payload).then(unwrap),
  cancelEmailChange: async () =>
    await apiClient.delete<ApiResponse<unknown>>("/users/me/email-change").then(unwrap),
  /** From the link in the new inbox; works signed out. */
  confirmEmailChange: async (token: string) =>
    await apiClient.post<ApiResponse<unknown>>("/auth/email-change/confirm", { token }).then(unwrap),
  signOutOthers: async () =>
    await apiClient
      .post<ApiResponse<{ signedOut: number }>>("/auth/sessions/revoke-others")
      .then(unwrap),
};

/** Firm-level settings for admins: roles, seats and API keys. */
export const firmSettingsAPI = {
  roles: async () => await apiClient.get<ApiResponse<RoleInfo[]>>("/admin/roles").then(unwrap),
  resendInvitation: async (id: string) =>
    await apiClient
      .post<ApiResponse<unknown>>(`/admin/users/${id}/resend-invitation`)
      .then(unwrap),
  resetMfa: async (id: string) =>
    await apiClient.post<ApiResponse<unknown>>(`/admin/users/${id}/mfa/reset`).then(unwrap),
  subscription: async (orgId: string) =>
    await apiClient
      .get<ApiResponse<Subscription>>(`/organizations/${orgId}/subscription`)
      .then(unwrap),
  apiKeys: async (orgId: string) =>
    await apiClient.get<ApiResponse<ApiKey[]>>(`/organizations/${orgId}/api-keys`).then(unwrap),
  generateApiKey: async ({
    orgId,
    ...payload
  }: {
    orgId: string;
    environment: string;
    expirationDays?: number;
  }) =>
    await apiClient
      .post<ApiResponse<ApiKeyWithSecret>>(`/organizations/${orgId}/api-keys/generate`, payload)
      .then(unwrap),
  rotateApiKey: async ({ orgId, id, reason }: { orgId: string; id: string; reason?: string }) =>
    await apiClient
      .post<ApiResponse<ApiKeyWithSecret>>(`/organizations/${orgId}/api-keys/${id}/rotate`, {
        reason,
      })
      .then(unwrap),
  /** The reason is required and goes into the audit log. */
  revokeApiKey: async ({ orgId, id, reason }: { orgId: string; id: string; reason: string }) =>
    await apiClient
      .post<ApiResponse<unknown>>(`/organizations/${orgId}/api-keys/${id}/revoke`, { reason })
      .then(unwrap),
};

/** LegalConnect's own staff and platform-wide defaults. */
export const platformAdminAPI = {
  settings: async () =>
    await apiClient.get<ApiResponse<PlatformSettings>>("/admin/platform/settings").then(unwrap),
  /** Platform admins only; any subset. Attempts 3–50, minutes 1–1440. */
  updateSettings: async (patch: Partial<PlatformSettings>) =>
    await apiClient
      .put<ApiResponse<PlatformSettings>>("/admin/platform/settings", patch)
      .then(unwrap),
  staff: async () =>
    await apiClient.get<ApiResponse<PlatformStaff[]>>("/admin/platform/staff").then(unwrap),
  inviteStaff: async (payload: {
    email: string;
    firstName: string;
    lastName: string;
    platformRole: PlatformRole;
  }) =>
    await apiClient
      .post<ApiResponse<PlatformStaff>>("/admin/platform/staff/invite", payload)
      .then(unwrap),
  changeRole: async ({ userId, platformRole }: { userId: string; platformRole: PlatformRole }) =>
    await apiClient
      .patch<ApiResponse<PlatformStaff>>(`/admin/platform/staff/${userId}/role`, { platformRole })
      .then(unwrap),
  removeStaff: async (userId: string) =>
    await apiClient.delete<ApiResponse<unknown>>(`/admin/platform/staff/${userId}`).then(unwrap),
};
